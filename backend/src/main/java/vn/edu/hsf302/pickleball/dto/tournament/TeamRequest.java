package vn.edu.hsf302.pickleball.dto.tournament;

import java.util.List;

public record TeamRequest(String teamName, List<String> memberAccountIds) {}
