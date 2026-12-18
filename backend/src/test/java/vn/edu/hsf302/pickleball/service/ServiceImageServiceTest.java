package vn.edu.hsf302.pickleball.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.exception.ContractException;

class ServiceImageServiceTest {
    @TempDir Path tempDirectory;

    @Test
    void storesValidPngWithGeneratedNameAndReturnsPublicUrl() throws Exception {
        var catalog = mock(VenueCatalogService.class);
        when(catalog.updateOfferingImage(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.eq(3L),
                org.mockito.ArgumentMatchers.eq(7L), org.mockito.ArgumentMatchers.any()))
                .thenReturn(null);
        var service = new ServiceImageService(catalog, tempDirectory.toString());
        var png = new MockMultipartFile("file", "racket.png", "image/png",
                new byte[] {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0});

        var result = service.upload(new Actor(9L, "staff", 3L), 3L, 7L, png);

        assertTrue(result.imageUrl().matches("/api/v1/uploads/services/[0-9a-f-]{36}\\.png"));
        assertTrue(Files.isRegularFile(tempDirectory.resolve("services")
                .resolve(result.imageUrl().substring(result.imageUrl().lastIndexOf('/') + 1))));
        assertEquals("image/png", service.read(result.imageUrl().substring(result.imageUrl().lastIndexOf('/') + 1))
                .mediaType().toString());
    }

    @Test
    void rejectsUnsupportedTypeAndOversizedImageBeforeUpdatingCatalog() {
        var catalog = mock(VenueCatalogService.class);
        var service = new ServiceImageService(catalog, tempDirectory.toString());
        var unsupported = new MockMultipartFile("file", "payload.svg", "image/svg+xml", new byte[] {1, 2, 3});
        var oversized = new MockMultipartFile("file", "large.png", "image/png", new byte[2 * 1024 * 1024 + 1]);

        var unsupportedError = assertThrows(ContractException.class,
                () -> service.upload(new Actor(9L, "admin", null), 3L, 7L, unsupported));
        var oversizedError = assertThrows(ContractException.class,
                () -> service.upload(new Actor(9L, "admin", null), 3L, 7L, oversized));

        assertEquals(400, unsupportedError.status().value());
        assertEquals(400, oversizedError.status().value());
        verify(catalog, never()).updateOfferingImage(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void rejectsMismatchedImageSignature() {
        var catalog = mock(VenueCatalogService.class);
        var service = new ServiceImageService(catalog, tempDirectory.toString());
        var fakePng = new MockMultipartFile("file", "payload.png", "image/png", "not an image".getBytes());

        var error = assertThrows(ContractException.class,
                () -> service.upload(new Actor(9L, "admin", null), 3L, 7L, fakePng));

        assertEquals(400, error.status().value());
        verify(catalog, never()).updateOfferingImage(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.anyLong(),
                org.mockito.ArgumentMatchers.anyLong(), org.mockito.ArgumentMatchers.any());
    }

    @Test
    void resettingImageClearsDatabaseUrlAndRemovesManagedFile() throws Exception {
        String filename = "a7a4be73-1c1e-4e49-94cc-6284bdf5a298.png";
        Path storedFile = tempDirectory.resolve("services").resolve(filename);
        Files.createDirectories(storedFile.getParent());
        Files.write(storedFile, new byte[] {1});
        var catalog = mock(VenueCatalogService.class);
        when(catalog.updateOfferingImage(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.eq(3L),
                org.mockito.ArgumentMatchers.eq(7L), org.mockito.ArgumentMatchers.isNull()))
                .thenReturn("/api/v1/uploads/services/" + filename);
        var service = new ServiceImageService(catalog, tempDirectory.toString());

        service.reset(new Actor(9L, "staff", 3L), 3L, 7L);

        assertTrue(Files.notExists(storedFile));
    }

    @Test
    void publicImageReadRejectsPathTraversal() {
        var service = new ServiceImageService(mock(VenueCatalogService.class), tempDirectory.toString());

        var error = assertThrows(ContractException.class, () -> service.read("../secret.png"));

        assertEquals(404, error.status().value());
    }
}
