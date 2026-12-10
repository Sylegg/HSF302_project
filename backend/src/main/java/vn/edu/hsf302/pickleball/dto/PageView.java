package vn.edu.hsf302.pickleball.dto;

import java.util.List;

public record PageView<T>(List<T> items, int page, int size, long totalItems) {
    public PageView {
        items = List.copyOf(items);
    }
}
