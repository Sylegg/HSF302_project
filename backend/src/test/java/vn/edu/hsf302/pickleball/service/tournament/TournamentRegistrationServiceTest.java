package vn.edu.hsf302.pickleball.service.tournament;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import vn.edu.hsf302.pickleball.dto.Actor;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRegistrationView;
import vn.edu.hsf302.pickleball.dto.tournament.TeamRequest;
import vn.edu.hsf302.pickleball.entity.tournament.Tournament;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentRepository;
import vn.edu.hsf302.pickleball.repository.tournament.TournamentTeamRepository;
import vn.edu.hsf302.pickleball.service.tournament.impl.TournamentRegistrationServiceImpl;

class TournamentRegistrationServiceTest {
    private final TournamentRepository tournaments = mock(TournamentRepository.class);
    private final TournamentTeamRepository teams = mock(TournamentTeamRepository.class);
    private final TournamentRegistrationService service = new TournamentRegistrationServiceImpl(tournaments, teams);
    private final Actor customer = new Actor(3L, "customer", null);
    private final TeamRequest request = new TeamRequest("Đội đôi", List.of("3", "4"));

    /** Kiểm tra xác nhận và đọc lại đăng ký theo tài khoản. */
    @Test
    void confirmsAnEligibleTeamAndReadsTheCustomerRegistration() {
        prepareOpenTournament();
        var confirmed = new TeamRegistrationView(1, "confirmed");
        when(teams.insertConfirmed(8L, 3L, 4L, "Đội đôi")).thenReturn(confirmed);

        assertThat(service.registerTeam(customer, 8L, request)).isEqualTo(confirmed);
        when(teams.findRegistration(8L, 3L)).thenReturn(Optional.of(confirmed));
        assertThat(service.readOwnRegistration(customer, 8L)).contains(confirmed);
    }

    @Test
    void returnsEmptyWhenTheCustomerHasNoRegistration() {
        when(teams.findRegistration(8L, 3L)).thenReturn(Optional.empty());
        assertThat(service.readOwnRegistration(customer, 8L)).isEmpty();
    }

    /** Kiểm tra mỗi Customer chỉ thuộc một đội trong giải. */
    @Test
    void rejectsAPartnerAlreadyRegisteredInTheTournament() {
        prepareOpenTournament();
        when(teams.findRegistration(8L, 4L)).thenReturn(Optional.of(new TeamRegistrationView(1, "confirmed")));

        assertThatThrownBy(() -> service.registerTeam(customer, 8L, request))
                .isInstanceOf(ContractException.class).hasMessageContaining("đã thuộc đội khác");
    }

    /** Kiểm tra giới hạn số đội khi giải đã đủ suất. */
    @Test
    void rejectsAFullTournament() {
        prepareOpenTournament();
        when(tournaments.countOccupiedTeamSlots(8L)).thenReturn(2L);

        assertThatThrownBy(() -> service.registerTeam(customer, 8L, request))
                .isInstanceOf(ContractException.class).hasMessageContaining("Không còn suất đăng ký");
    }

    /** Kiểm tra người gửi phải thuộc chính đội đăng ký. */
    @Test
    void rejectsARequestThatOmitsTheAuthenticatedCustomer() {
        var otherTeam = new TeamRequest(null, List.of("4", "5"));

        assertThatThrownBy(() -> service.registerTeam(customer, 8L, otherTeam))
                .isInstanceOf(ContractException.class).hasMessageContaining("tài khoản của bạn");
        verifyNoInteractions(tournaments, teams);
    }

    /** Kiểm tra người gửi có thể đăng ký hộ hai hội viên khác. */
    @Test
    void registersTwoOtherCustomersByPhone() {
        prepareOpenTournament();
        when(teams.findCustomerIdByPhone("0901234567")).thenReturn(Optional.of(4L));
        when(teams.findCustomerIdByPhone("0901234568")).thenReturn(Optional.of(5L));
        when(teams.lockActiveCustomer(5L)).thenReturn(true);
        var confirmed = new TeamRegistrationView(1, "confirmed");
        when(teams.insertConfirmed(8L, 3L, 4L, "An", 5L, "Bình", "Đội đôi")).thenReturn(confirmed);
        var proxy = new TeamRequest("Đội đôi", null, List.of(
                new TeamRequest.Member("An", "090 123 4567"),
                new TeamRequest.Member("Bình", "0901234568")));

        assertThat(service.registerTeam(customer, 8L, proxy)).isEqualTo(confirmed);
        when(teams.findSubmittedRegistration(8L, 3L)).thenReturn(Optional.of(confirmed));
        assertThat(service.readOwnRegistration(customer, 8L)).contains(confirmed);
    }

    @Test
    void confirmsTeamUsingTheRegisteredPhoneOfThePartner() {
        prepareOpenTournament();
        var phoneRequest = new TeamRequest("Đội đôi", null, null, "090 123 4567");
        var confirmed = new TeamRegistrationView(1, "confirmed");
        when(teams.findCustomerIdByPhone("0901234567")).thenReturn(Optional.of(4L));
        when(teams.insertConfirmed(8L, 3L, 4L, "Đội đôi")).thenReturn(confirmed);

        assertThat(service.registerTeam(customer, 8L, phoneRequest)).isEqualTo(confirmed);
    }

    @Test
    void rejectsTheAuthenticatedCustomersOwnPhone() {
        prepareOpenTournament();
        when(teams.findCustomerIdByPhone("0901234567")).thenReturn(Optional.of(3L));
        var phoneRequest = new TeamRequest(null, null, null, "0901234567");

        assertThatThrownBy(() -> service.registerTeam(customer, 8L, phoneRequest))
                .isInstanceOf(ContractException.class).hasMessageContaining("phải khác số của bạn");
    }

    @Test
    void rejectsPhoneThatDoesNotBelongToAnActiveCustomer() {
        prepareOpenTournament();
        when(teams.findCustomerIdByPhone("0901234567")).thenReturn(Optional.empty());
        var phoneRequest = new TeamRequest(null, null, null, "0901234567");

        assertThatThrownBy(() -> service.registerTeam(customer, 8L, phoneRequest))
                .isInstanceOf(ContractException.class).hasMessageContaining("Không tìm thấy đồng đội");
    }

    /** Chuẩn bị một giải đang mở với hai tài khoản hợp lệ. */
    private void prepareOpenTournament() {
        var tournament = new Tournament(1L, 1L);
        tournament.configure(null, null, 2, null);
        tournament.openRegistration();
        when(tournaments.lockForRegistration(8L)).thenReturn(Optional.of(tournament));
        when(teams.lockActiveCustomer(3L)).thenReturn(true);
        when(teams.lockActiveCustomer(4L)).thenReturn(true);
    }
}
