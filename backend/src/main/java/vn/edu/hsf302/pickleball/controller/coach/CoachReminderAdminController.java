package vn.edu.hsf302.pickleball.controller.coach;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.hsf302.pickleball.service.coach.CoachReminderService;

@RestController
@RequestMapping("/api/v1/admin/coaches/reminders")
public class CoachReminderAdminController {
    private final CoachReminderService reminders;

    public CoachReminderAdminController(CoachReminderService reminders) {
        this.reminders = reminders;
    }

    @PostMapping("/send-tomorrow")
    public CoachReminderService.ReminderRun sendTomorrow() {
        return reminders.sendTomorrow();
    }
}
