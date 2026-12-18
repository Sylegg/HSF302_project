package vn.edu.hsf302.pickleball.service.tournament;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.tournament.TournamentRequest;
import vn.edu.hsf302.pickleball.entity.tournament.Tournament;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.venue.BranchRepository;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentRepository;
import vn.edu.hsf302.pickleball.service.tournament.impl.TournamentServiceImpl;

class TournamentServiceTest {
    private final TournamentRepository tournaments = mock(TournamentRepository.class);
    private final BranchRepository branches = mock(BranchRepository.class);
    private final TournamentService service = new TournamentServiceImpl(tournaments, branches);
    private final Actor admin = new Actor(1L, "admin", null);

    /** Kiểm tra luồng ẩn nháp, công bố và đóng đăng ký. */
    @Test
    void draftIsHiddenAndPublishedTournamentCanBeClosedByBranchStaff() {
        var tournament = new Tournament(5L, 1L);
        ReflectionTestUtils.setField(tournament, "id", 8L);
        tournament.configure(null, null, 16, null);
        when(tournaments.findForUpdate(8L, 5L)).thenReturn(Optional.of(tournament));

        var visibleStatuses = List.of("registration_open", "registration_closed", "in_progress", "completed");
        when(tournaments.findByIdAndStatusIn(8L, visibleStatuses))
                .thenAnswer(call -> visibleStatuses.contains(tournament.getStatus())
                        ? Optional.of(tournament) : Optional.empty());
        var customer = new Actor(2L, "customer", null);

        assertThatThrownBy(() -> service.readPublished(customer, 8L))
                .isInstanceOf(ContractException.class)
                .hasMessage("Không tìm thấy tài nguyên.");
        assertThat(service.publishTournament(admin, 5L, 8L).status()).isEqualTo("registration_open");
        assertThat(service.readPublished(customer, 8L).tournamentId()).isEqualTo("8");
        var staff = new Actor(3L, "staff", 5L);
        assertThat(service.closeRegistration(staff, 5L, 8L).status()).isEqualTo("registration_closed");
        assertThat(service.closeRegistration(staff, 5L, 8L).status()).isEqualTo("registration_closed");
        assertThatThrownBy(() -> service.publishTournament(admin, 5L, 8L))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("STATE_CONFLICT");
    }

    /** Kiểm tra giới hạn thao tác của Staff. */
    @Test
    void staffCannotMutateTournamentOutsideAssignedBranchOrCreateTournament() {
        var staff = new Actor(3L, "staff", 6L);
        assertThatThrownBy(() -> service.closeRegistration(staff, 5L, 8L))
                .isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.saveTournament(staff, 6L, null,
                new TournamentRequest(null, null, 16, null)))
                .isInstanceOf(AccessDeniedException.class);
        verifyNoInteractions(tournaments, branches);
    }

    @Test
    void rejectsCreatingOrUpdatingATournamentWithCapacityForOneTeam() {
        var request = new TournamentRequest(null, null, 1, null);

        for (Long id : new Long[] {null, 8L}) {
            assertThatThrownBy(() -> service.saveTournament(admin, 5L, id, request))
                    .isInstanceOf(ContractException.class)
                    .hasMessageContaining("tối thiểu 2 đội");
        }
        verifyNoInteractions(tournaments, branches);
    }

    @Test
    void rejectsPublishingALegacyDraftWithCapacityForOneTeam() {
        var tournament = new Tournament(5L, 1L);
        tournament.configure(null, null, 1, null);
        when(tournaments.findForUpdate(8L, 5L)).thenReturn(Optional.of(tournament));

        assertThatThrownBy(() -> service.publishTournament(admin, 5L, 8L))
                .isInstanceOf(ContractException.class).hasMessageContaining("tối thiểu 2 đội");
        assertThat(tournament.getStatus()).isEqualTo("draft");
    }

    /** Kiểm tra hai mốc đăng ký tại độ chính xác lưu trữ. */
    @Test
    void registrationWindowMustRemainOrderedAtDatabasePrecision() {
        var request = new TournamentRequest(Instant.parse("2027-01-01T10:00:00.000001Z"),
                Instant.parse("2027-01-01T10:00:00.000002Z"), 16, null);

        assertThatThrownBy(() -> service.saveTournament(admin, 5L, null, request))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("VALIDATION_FAILED");
        verifyNoInteractions(tournaments, branches);
    }

    @Test
    void rejectsBackdatingButPreservesUnchangedRegistrationDates() {
        var tournament = new Tournament(5L, 1L);
        ReflectionTestUtils.setField(tournament, "id", 8L);
        when(tournaments.findForUpdate(8L, 5L)).thenReturn(Optional.of(tournament));
        var start = Instant.parse("2020-01-01T01:00:00Z");
        var end = start.plusSeconds(3600);
        var request = new TournamentRequest(start, end, 16, "Cúp");
        assertThatThrownBy(() -> service.saveTournament(admin, 5L, 8L, request))
                .isInstanceOf(ContractException.class).hasMessageContaining("Mốc đăng ký");
        tournament.configure(java.time.LocalDateTime.ofInstant(start, java.time.ZoneOffset.UTC),
                java.time.LocalDateTime.ofInstant(end, java.time.ZoneOffset.UTC), 8, null);
        when(tournaments.save(tournament)).thenReturn(tournament);
        assertThat(service.saveTournament(admin, 5L, 8L, request).maxTeams()).isEqualTo(16);
        assertThatThrownBy(() -> service.publishTournament(admin, 5L, 8L))
                .isInstanceOf(ContractException.class).hasMessageContaining("hết hạn");
    }

    /** Kiểm tra sửa giải đã đóng mà vẫn giữ trạng thái hiện tại. */
    @Test
    void closedTournamentCanBeEditedWithoutReopeningRegistration() {
        var tournament = new Tournament(5L, 1L);
        ReflectionTestUtils.setField(tournament, "id", 8L);
        tournament.configure(null, null, 16, null);
        tournament.closeRegistration();
        when(tournaments.findForUpdate(8L, 5L)).thenReturn(Optional.of(tournament));
        when(tournaments.countOccupiedTeamSlots(8L)).thenReturn(4L);
        when(tournaments.save(tournament)).thenReturn(tournament);

        assertThatThrownBy(() -> service.saveTournament(admin, 5L, 8L, new TournamentRequest(null, null, 3, null)))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("STATE_CONFLICT");
        assertThat(tournament.getMaxTeams()).isEqualTo(16);
        var updated = service.saveTournament(admin, 5L, 8L, new TournamentRequest(null, null, 4, "Cúp"));
        assertThat(updated.status()).isEqualTo("registration_closed");
        assertThat(updated.maxTeams()).isEqualTo(4);
    }

    /** Kiểm tra xóa mềm bản nháp hoặc giải đã đóng đăng ký. */
    @Test
    void adminCanCancelDraftOrClosedTournamentAndRetry() {
        for (boolean closed : List.of(false, true)) {
            var tournament = new Tournament(5L, 1L);
            if (closed) tournament.closeRegistration();
            when(tournaments.findForUpdate(8L, 5L)).thenReturn(Optional.of(tournament));

            service.deleteTournament(admin, 5L, 8L);
            service.deleteTournament(admin, 5L, 8L);
            assertThat(tournament.getStatus()).isEqualTo("cancelled");
        }
    }

    /** Kiểm tra giới hạn trạng thái và quyền khi xóa. */
    @Test
    void openTournamentCannotBeEditedOrDeletedAndStaffCannotDelete() {
        var tournament = new Tournament(5L, 1L);
        tournament.openRegistration();
        when(tournaments.findForUpdate(8L, 5L)).thenReturn(Optional.of(tournament));

        assertThatThrownBy(() -> service.saveTournament(admin, 5L, 8L, new TournamentRequest(null, null, 16, null)))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("STATE_CONFLICT");
        assertThatThrownBy(() -> service.deleteTournament(admin, 5L, 8L))
                .isInstanceOf(ContractException.class)
                .extracting(error -> ((ContractException) error).code()).isEqualTo("STATE_CONFLICT");
        assertThatThrownBy(() -> service.deleteTournament(new Actor(3L, "staff", 5L), 5L, 8L))
                .isInstanceOf(AccessDeniedException.class);
        assertThat(tournament.getStatus()).isEqualTo("registration_open");
    }
}
