package vn.edu.hsf302.pickleball.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import vn.edu.hsf302.pickleball.config.AccountPrincipal;
import vn.edu.hsf302.pickleball.config.SecurityConfiguration;
import vn.edu.hsf302.pickleball.entity.account.Account;
import vn.edu.hsf302.pickleball.exception.ContractException;
import vn.edu.hsf302.pickleball.repository.account.AccountRepository;
import vn.edu.hsf302.pickleball.service.ServiceImageService;
import vn.edu.hsf302.pickleball.service.ServiceImageService.ImageUrlView;

@ActiveProfiles({"dev","legacy-api"})
@WebMvcTest(ServiceImageController.class)
@Import(SecurityConfiguration.class)
class ServiceImageControllerTest {
    private static final long BRANCH_ID = 3L;
    private static final long OFFERING_ID = 7L;
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 0};

    @Autowired MockMvc mvc;
    @MockitoBean AccountRepository accounts;
    @MockitoBean ServiceImageService images;

    @Test
    void adminCanUploadServiceImage() throws Exception {
        when(images.upload(any(), eq(BRANCH_ID), eq(OFFERING_ID), any()))
                .thenReturn(new ImageUrlView("/api/v1/uploads/services/a7a4be73-1c1e-4e49-94cc-6284bdf5a298.png"));

        mvc.perform(multipart(imagePath()).file(pngFile()).with(user(principal("admin", null))).with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.imageUrl").value(
                        "/api/v1/uploads/services/a7a4be73-1c1e-4e49-94cc-6284bdf5a298.png"));
    }

    @Test
    void staffAssignedToBranchCanUploadServiceImage() throws Exception {
        when(images.upload(any(), eq(BRANCH_ID), eq(OFFERING_ID), any()))
                .thenReturn(new ImageUrlView("/api/v1/uploads/services/a7a4be73-1c1e-4e49-94cc-6284bdf5a298.png"));

        mvc.perform(multipart(imagePath()).file(pngFile()).with(user(principal("staff", BRANCH_ID))).with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void staffFromAnotherBranchAndCustomerAreForbidden() throws Exception {
        mvc.perform(multipart(imagePath()).file(pngFile()).with(user(principal("staff", 4L))).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(multipart(imagePath()).file(pngFile()).with(user(principal("customer", null))).with(csrf()))
                .andExpect(status().isForbidden());

        verify(images, never()).upload(any(), anyLong(), anyLong(), any());
    }

    @Test
    void guestCannotUploadServiceImage() throws Exception {
        mvc.perform(multipart(imagePath()).file(pngFile()).with(csrf()))
                .andExpect(status().isUnauthorized());
        verify(images, never()).upload(any(), anyLong(), anyLong(), any());
    }

    @Test
    void rejectedUploadReturnsBadRequest() throws Exception {
        doThrow(ContractException.invalidRequest("Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP."))
                .when(images).upload(any(), eq(BRANCH_ID), eq(OFFERING_ID), any());
        var svg = new MockMultipartFile("file", "test.svg", "image/svg+xml", new byte[] {1, 2, 3});

        mvc.perform(multipart(imagePath()).file(svg).with(user(principal("admin", null))).with(csrf()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void oversizedUploadReturnsBadRequest() throws Exception {
        doThrow(ContractException.invalidRequest("Ảnh bắt buộc và dung lượng tối đa là 2 MB."))
                .when(images).upload(any(), eq(BRANCH_ID), eq(OFFERING_ID), any());
        var oversized = new MockMultipartFile("file", "large.png", "image/png", new byte[2 * 1024 * 1024 + 1]);

        mvc.perform(multipart(imagePath()).file(oversized).with(user(principal("admin", null))).with(csrf()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void publicImageRouteReturnsCorrectImageContentType() throws Exception {
        String filename = "a7a4be73-1c1e-4e49-94cc-6284bdf5a298.png";
        when(images.read(filename)).thenReturn(new ServiceImageService.StoredImage(
                new ByteArrayResource(PNG), MediaType.IMAGE_PNG));

        mvc.perform(get("/api/v1/uploads/services/" + filename))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));
    }

    private AccountPrincipal principal(String role, Long branchId) {
        long accountId = 29L;
        var account = org.mockito.Mockito.mock(Account.class);
        when(account.getId()).thenReturn(accountId);
        when(account.getRole()).thenReturn(role);
        when(account.getStaffBranchId()).thenReturn(branchId);
        when(account.getPhone()).thenReturn("+12025550129");
        when(account.getEmail()).thenReturn("service-image@test.invalid");
        when(account.getPasswordHash()).thenReturn("unused");
        when(account.isActive()).thenReturn(true);
        when(accounts.findById(accountId)).thenReturn(Optional.of(account));
        return new AccountPrincipal(account);
    }

    private static String imagePath() {
        return "/api/v1/ops/branches/" + BRANCH_ID + "/services/" + OFFERING_ID + "/image";
    }

    private static MockMultipartFile pngFile() {
        return new MockMultipartFile("file", "test.png", "image/png", PNG);
    }
}
