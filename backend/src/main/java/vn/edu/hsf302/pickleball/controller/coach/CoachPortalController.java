package vn.edu.hsf302.pickleball.controller.coach;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.AccountView;
import vn.edu.hsf302.pickleball.dto.account.AccountApi.RegisterRequest;
import vn.edu.hsf302.pickleball.service.account.AccountService;
import vn.edu.hsf302.pickleball.service.coach.CoachPortal;
import java.time.LocalDate;
import java.util.List;
import vn.edu.hsf302.pickleball.service.coach.Coaches;

@org.springframework.context.annotation.Profile("legacy-api")
@RestController
@RequestMapping("/api/v1")
public class CoachPortalController {
    private final CoachPortal portal;
    private final AccountService accounts;
    private final Coaches coaches;

    CoachPortalController(CoachPortal portal, AccountService accounts, Coaches coaches) {
        this.coaches = coaches;
        this.portal = portal;
        this.accounts = accounts;
    }

    @PostMapping("/admin/coaches/{id}/account")
    AccountView provision(@PathVariable long id, @Valid @RequestBody RegisterRequest request) {
        return accounts.provisionCoach(id, request);
    }

    @PostMapping("/admin/coaches/{id}/temporary-password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reissue(@PathVariable long id) {
        accounts.reissueCoachPassword(id);
    }

    @GetMapping("/coach/me")
    Object me(@AuthenticationPrincipal AccountPrincipal user) {
        return portal.profile(user.accountId());
    }
    record Profile(@NotBlank @Size(min=2,max=100) String displayName,@Size(max=1000) String bio,
                   @Size(max=160) String specialization,@Min(0) @Max(80) Integer experienceYears) {}
    @PutMapping("/coach/me/profile")
    Object update(@AuthenticationPrincipal AccountPrincipal user,@Valid @RequestBody Profile profile) {
        return portal.updateProfile(user.accountId(), user.coachId(), profile.displayName(), profile.bio(),
                profile.specialization(), profile.experienceYears());
    }

    record Availability(List<Coaches.Hour> slots) {}

    @GetMapping("/coach/me/availability")
    Availability availability(@AuthenticationPrincipal AccountPrincipal user) {
        return new Availability(coaches.ownAvailability(user.accountId(), user.coachId()));
    }

    @PutMapping("/coach/me/availability")
    Availability updateAvailability(@AuthenticationPrincipal AccountPrincipal user, @RequestBody Availability request) {
        return new Availability(coaches.updateOwnAvailability(user.accountId(), user.coachId(), request.slots()));
    }

    @GetMapping("/coach/me/updates")
    Object updates(@AuthenticationPrincipal AccountPrincipal user) {
        return portal.updates(user.coachId());
    }

    @GetMapping("/coach/me/sessions")
    Object sessions(@AuthenticationPrincipal AccountPrincipal user,@RequestParam String view,
                    @RequestParam LocalDate fromDate,@RequestParam LocalDate toDate,
                    @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return portal.sessions(user.coachId(),view,fromDate,toDate,page,size);
    }
    @GetMapping("/coach/me/stats")
    Object stats(@AuthenticationPrincipal AccountPrincipal user,@RequestParam LocalDate fromDate,
                 @RequestParam LocalDate toDate,@RequestParam(defaultValue="month") String granularity) {
        return portal.stats(user.coachId(),fromDate,toDate,granularity);
    }
    @GetMapping("/coach/me/next")
    Object next(@AuthenticationPrincipal AccountPrincipal user) { return portal.next(user.coachId()); }

    @GetMapping("/coach-avatars/{id}")
    ResponseEntity<byte[]> avatar(@PathVariable long id) {
        var image = portal.avatarBytes(id);
        return image.isEmpty() ? ResponseEntity.notFound().build() : ResponseEntity.ok()
                .cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_PNG).body(image.get());
    }
    @PutMapping(value="/coach/me/avatar",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void upload(@AuthenticationPrincipal AccountPrincipal user,@RequestPart("file") org.springframework.web.multipart.MultipartFile file) {
        portal.avatar(user.coachId(),file);
    }
    @PutMapping(value="/admin/coaches/{id}/avatar",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void adminUpload(@PathVariable long id,@RequestPart("file") org.springframework.web.multipart.MultipartFile file) {
        portal.avatar(id,file);
    }
}
