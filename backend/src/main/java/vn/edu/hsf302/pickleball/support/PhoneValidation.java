package vn.edu.hsf302.pickleball.support;

import vn.edu.hsf302.pickleball.exception.ContractException;

public final class PhoneValidation {
    public static final String FORMAT = "0[0-9]{9}";
    public static final String MESSAGE = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.";

    private PhoneValidation() {}

    public static String requireValid(String value) {
        if (value == null || !value.matches(FORMAT)) throw ContractException.validation(MESSAGE);
        return value;
    }
}
