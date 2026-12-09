package vn.edu.hsf302.pickleball.dto.tournament;

import java.time.Instant;

public record TournamentRequest(Instant registrationStart, Instant registrationEnd,
                                Integer maxTeams, String prizeDescription) {}
