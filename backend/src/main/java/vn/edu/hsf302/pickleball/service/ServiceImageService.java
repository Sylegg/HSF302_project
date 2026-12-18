package vn.edu.hsf302.pickleball.service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.exception.ContractException;

@Service
public class ServiceImageService {
    private static final Logger log = LoggerFactory.getLogger(ServiceImageService.class);
    private static final long MAX_IMAGE_SIZE = 2L * 1024 * 1024;
    private static final String PUBLIC_PATH = "/api/v1/uploads/services/";
    private final Path servicesDirectory;
    private final VenueCatalogService catalog;

    public ServiceImageService(VenueCatalogService catalog, @Value("${app.upload.dir:uploads}") String uploadDirectory) {
        this.catalog = catalog;
        this.servicesDirectory = Path.of(uploadDirectory).toAbsolutePath().normalize().resolve("services");
    }

    public ImageUrlView upload(Actor actor, long branchId, long offeringId, MultipartFile file) {
        String extension = validatedExtension(file);
        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException failure) {
            throw new UncheckedIOException("Unable to read uploaded service image.", failure);
        }
        validateSignature(extension, content);

        String filename = UUID.randomUUID() + extension;
        Path target = servicesDirectory.resolve(filename).normalize();
        if (!target.getParent().equals(servicesDirectory)) {
            throw ContractException.invalidRequest("Tên tệp ảnh không hợp lệ.");
        }
        try {
            Files.createDirectories(servicesDirectory);
            Files.write(target, content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        } catch (IOException failure) {
            throw new UncheckedIOException("Unable to store uploaded service image.", failure);
        }

        String imageUrl = PUBLIC_PATH + filename;
        String previousImageUrl;
        try {
            previousImageUrl = catalog.updateOfferingImage(actor, branchId, offeringId, imageUrl);
        } catch (RuntimeException failure) {
            deleteQuietly(target);
            throw failure;
        }
        deleteManagedImage(previousImageUrl);
        return new ImageUrlView(imageUrl);
    }

    public void reset(Actor actor, long branchId, long offeringId) {
        String previousImageUrl = catalog.updateOfferingImage(actor, branchId, offeringId, null);
        deleteManagedImage(previousImageUrl);
    }

    public StoredImage read(String filename) {
        if (filename == null || !filename.matches(
                "(?i)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|jpeg|png|webp)")) {
            throw ContractException.notFound();
        }
        Path path = servicesDirectory.resolve(filename).normalize();
        try {
            if (!path.getParent().equals(servicesDirectory)
                    || !Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)
                    || !path.toRealPath().startsWith(servicesDirectory.toRealPath())) {
                throw ContractException.notFound();
            }
        } catch (IOException failure) {
            throw ContractException.notFound();
        }
        return new StoredImage(new FileSystemResource(path), mediaType(filename));
    }

    private static String validatedExtension(MultipartFile file) {
        if (file == null || file.isEmpty() || file.getSize() > MAX_IMAGE_SIZE) {
            throw ContractException.invalidRequest("Ảnh bắt buộc và dung lượng tối đa là 2 MB.");
        }
        String originalName = file.getOriginalFilename();
        int dot = originalName == null ? -1 : originalName.lastIndexOf('.');
        if (dot < 0) throw ContractException.invalidRequest("Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP.");
        String extension = originalName.substring(dot).toLowerCase(Locale.ROOT);
        String expectedType = switch (extension) {
            case ".jpg", ".jpeg" -> "image/jpeg";
            case ".png" -> "image/png";
            case ".webp" -> "image/webp";
            default -> throw ContractException.invalidRequest("Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP.");
        };
        if (!expectedType.equalsIgnoreCase(file.getContentType())) {
            throw ContractException.invalidRequest("Định dạng nội dung ảnh không khớp với phần mở rộng tệp.");
        }
        return extension;
    }

    private static void validateSignature(String extension, byte[] bytes) {
        boolean valid = switch (extension) {
            case ".jpg", ".jpeg" -> bytes.length >= 3
                    && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff;
            case ".png" -> bytes.length >= 8 && (bytes[0] & 0xff) == 0x89
                    && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G'
                    && bytes[4] == 13 && bytes[5] == 10 && bytes[6] == 26 && bytes[7] == 10;
            case ".webp" -> bytes.length >= 12 && ascii(bytes, 0, "RIFF") && ascii(bytes, 8, "WEBP");
            default -> false;
        };
        if (!valid) throw ContractException.invalidRequest("Tệp tải lên không phải ảnh hợp lệ.");
    }

    private static boolean ascii(byte[] bytes, int offset, String value) {
        for (int i = 0; i < value.length(); i++) {
            if (bytes[offset + i] != (byte) value.charAt(i)) return false;
        }
        return true;
    }

    private static MediaType mediaType(String filename) {
        String extension = filename.substring(filename.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        return switch (extension) {
            case "jpg", "jpeg" -> MediaType.IMAGE_JPEG;
            case "png" -> MediaType.IMAGE_PNG;
            case "webp" -> MediaType.parseMediaType("image/webp");
            default -> throw ContractException.notFound();
        };
    }

    private void deleteManagedImage(String imageUrl) {
        if (imageUrl == null || !imageUrl.startsWith(PUBLIC_PATH)) return;
        String filename = imageUrl.substring(PUBLIC_PATH.length());
        if (!filename.matches("(?i)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|jpeg|png|webp)")) {
            return;
        }
        deleteQuietly(servicesDirectory.resolve(filename).normalize());
    }

    private static void deleteQuietly(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException failure) {
            log.warn("Could not remove a retired service image.");
        }
    }

    public record ImageUrlView(String imageUrl) {}
    public record StoredImage(Resource resource, MediaType mediaType) {}
}
