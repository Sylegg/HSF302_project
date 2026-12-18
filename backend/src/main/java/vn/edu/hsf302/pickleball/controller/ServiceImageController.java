package vn.edu.hsf302.pickleball.controller;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.service.ServiceImageService;
import vn.edu.hsf302.pickleball.service.ServiceImageService.ImageUrlView;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
public class ServiceImageController {
    private final ServiceImageService images;

    public ServiceImageController(ServiceImageService images) {
        this.images = images;
    }

    @PostMapping(value = "/ops/branches/{branchId}/services/{serviceId}/image",
            consumes = "multipart/form-data")
    public ResponseEntity<ImageUrlView> upload(
            @AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable long branchId,
            @PathVariable long serviceId,
            @RequestPart("file") MultipartFile file
    ) {
        return ResponseEntity.ok(images.upload(principal.actor(), branchId, serviceId, file));
    }

    @DeleteMapping("/ops/branches/{branchId}/services/{serviceId}/image")
    public ResponseEntity<Void> reset(
            @AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable long branchId,
            @PathVariable long serviceId
    ) {
        images.reset(principal.actor(), branchId, serviceId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/uploads/services/{filename}")
    public ResponseEntity<Resource> image(@PathVariable String filename) {
        var stored = images.read(filename);
        return ResponseEntity.status(HttpStatus.OK)
                .contentType(stored.mediaType())
                .cacheControl(CacheControl.noCache())
                .header("X-Content-Type-Options", "nosniff")
                .body(stored.resource());
    }
}
