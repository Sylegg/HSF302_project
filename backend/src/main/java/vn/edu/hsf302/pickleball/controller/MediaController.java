package vn.edu.hsf302.pickleball.controller;

import org.springframework.context.annotation.Profile;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;
import vn.edu.hsf302.pickleball.service.ServiceImageService;
import vn.edu.hsf302.pickleball.service.coach.CoachPortal;

/** Binary resources keep their persisted paths when the optional JSON endpoints are off. */
@Controller
@Profile("!legacy-api")
class MediaController {
    private final ServiceImageService images;
    private final CoachPortal coaches;

    MediaController(ServiceImageService images, CoachPortal coaches) {
        this.images = images;
        this.coaches = coaches;
    }

    @GetMapping("/api/v1/uploads/services/{filename}")
    ResponseEntity<Resource> image(@PathVariable String filename) {
        var file = images.read(filename);
        return ResponseEntity.ok().contentType(file.mediaType()).cacheControl(CacheControl.noCache())
                .header("X-Content-Type-Options","nosniff").body(file.resource());
    }

    @GetMapping("/api/v1/coach-avatars/{id}")
    ResponseEntity<byte[]> avatar(@PathVariable long id) {
        return coaches.avatarBytes(id).map(bytes -> ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.IMAGE_PNG).body(bytes)).orElseGet(() -> ResponseEntity.notFound().build());
    }
}
