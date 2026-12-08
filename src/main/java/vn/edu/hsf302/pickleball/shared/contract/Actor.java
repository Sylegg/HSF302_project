package vn.edu.hsf302.pickleball.shared.contract;

/** Identity established by the server, never populated from a client payload. */
public record Actor(long accountId, String role, Long staffBranchId) {}
