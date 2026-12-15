package vn.edu.hsf302.pickleball.service.payment;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import vn.edu.hsf302.pickleball.dto.payment.PaymentOperationsApi.Payout;
import vn.edu.hsf302.pickleball.exception.ContractException;

@Component
public final class PayoutCipher {
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public PayoutCipher(@Value("${REFUND_PAYOUT_KEY:}") String secret) {
        byte[] bytes = secret.isBlank() ? new byte[0] : Base64.getDecoder().decode(secret.strip());
        key = bytes.length == 32 ? new SecretKeySpec(bytes, "AES") : null;
    }

    boolean enabled() { return key != null; }

    byte[] encrypt(long id, Payout payout) {
        byte[] nonce = new byte[12];
        random.nextBytes(nonce);
        String value = String.join("\n", payout.bank().strip(), payout.account(), payout.holder().strip());
        byte[] encrypted = transform(id, Cipher.ENCRYPT_MODE, nonce, value.getBytes(StandardCharsets.UTF_8));
        return ByteBuffer.allocate(12 + encrypted.length).put(nonce).put(encrypted).array();
    }

    Payout decrypt(long id, byte[] data) {
        if (data == null || data.length < 29) throw ContractException.temporarilyUnavailable();
        ByteBuffer input = ByteBuffer.wrap(data);
        byte[] nonce = new byte[12];
        input.get(nonce);
        byte[] body = new byte[input.remaining()];
        input.get(body);
        String[] fields = new String(transform(id, Cipher.DECRYPT_MODE, nonce, body), StandardCharsets.UTF_8).split("\n");
        return new Payout("transfer", fields[0], fields[1], fields[2]);
    }

    private byte[] transform(long id, int mode, byte[] nonce, byte[] data) {
        if (!enabled()) throw ContractException.stateConflict("Chưa cấu hình khóa bảo vệ thông tin chuyển khoản.");
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(mode, key, new GCMParameterSpec(128, nonce));
            cipher.updateAAD(ByteBuffer.allocate(8).putLong(id).array());
            return cipher.doFinal(data);
        } catch (GeneralSecurityException e) {
            throw ContractException.stateConflict("Không xác minh được thông tin người nhận. Vui lòng kiểm tra khóa mã hóa.");
        }
    }
}
