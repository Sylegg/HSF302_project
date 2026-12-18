-- Ảnh dịch vụ được phục vụ qua /media/services/ thay cho đường dẫn REST cũ /api/v1/uploads/services/.
UPDATE dbo.branch_service_offering
SET image_url = N'/media/services/' + SUBSTRING(image_url, LEN(N'/api/v1/uploads/services/') + 1, 500)
WHERE image_url LIKE N'/api/v1/uploads/services/%';
