package com.habeshadrive.theorytest.service.storage;

import com.habeshadrive.theorytest.common.dto.AssetMetadata;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.config.CloudflareR2Config;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.*;

import java.io.IOException;
import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "storage.provider", havingValue = "r2")
public class R2StorageService {
    
    private final S3Client s3Client;
    private final CloudflareR2Config r2Config;
    
    private static final long MAX_FILE_SIZE = 50 * 1024 * 1024; // 10MB
    private static final String[] ALLOWED_IMAGE_TYPES = {
            "image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp", "image/svg+xml"
    };
    private static final String[] ALLOWED_VIDEO_TYPES = {
            "video/mp4", "video/webm", "video/ogg", "video/quicktime"
    };
    private static final String[] ALLOWED_DOCUMENT_TYPES = {
            "application/pdf", "application/msword", 
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    };
    
    /**
     * Upload file to R2 and return asset metadata
     */
    public AssetMetadata uploadFile(MultipartFile file, String folder, String assetType, 
                                   String alt, String caption, Integer order) {
        validateFile(file);
        
        String originalFilename = file.getOriginalFilename();
        String fileExtension = getFileExtension(originalFilename);
        String uniqueFilename = generateUniqueFilename(fileExtension);
        String key = folder + "/" + uniqueFilename;
        
        try {
            // Upload to R2
            PutObjectRequest putObjectRequest = PutObjectRequest.builder()
                    .bucket(r2Config.getBucketName())
                    .key(key)
                    .contentType(file.getContentType())
                    .contentLength(file.getSize())
                    .build();
            
            s3Client.putObject(putObjectRequest, RequestBody.fromBytes(file.getBytes()));
            
            log.info("Successfully uploaded file to R2: {}", key);
            
            // Build and return metadata with object key/path instead of full URL
            return AssetMetadata.builder()
                    .url(key)  // Store object key/path, not full URL
                    .alt(alt)
                    .order(order)
                    .type(assetType)
                    .caption(caption)
                    .size(file.getSize())
                    .filename(originalFilename)
                    .contentType(file.getContentType())
                    .uploadedAt(Instant.now().toString())
                    .build();
                    
        } catch (IOException e) {
            log.error("Failed to upload file to R2: {}", key, e);
            throw new BadRequestException("Failed to upload file: " + e.getMessage());
        } catch (S3Exception e) {
            log.error("S3 error while uploading file: {}", key, e);
            throw new BadRequestException("Storage error: " + e.getMessage());
        }
    }
    
    /**
     * Delete file from R2
     * @param keyOrUrl - Object key/path or full URL
     */
    public void deleteFile(String keyOrUrl) {
        try {
            String key = extractKeyFromUrl(keyOrUrl);
            
            DeleteObjectRequest deleteObjectRequest = DeleteObjectRequest.builder()
                    .bucket(r2Config.getBucketName())
                    .key(key)
                    .build();
            
            s3Client.deleteObject(deleteObjectRequest);
            
            log.info("Successfully deleted file from R2: {}", key);
            
        } catch (S3Exception e) {
            log.error("Failed to delete file from R2: {}", keyOrUrl, e);
            throw new BadRequestException("Failed to delete file: " + e.getMessage());
        }
    }
    
    /**
     * Delete multiple files from R2
     * @param keysOrUrls - List of object keys/paths or full URLs
     */
    public void deleteFiles(java.util.List<String> keysOrUrls) {
        if (keysOrUrls == null || keysOrUrls.isEmpty()) {
            return;
        }
        
        try {
            java.util.List<ObjectIdentifier> objectsToDelete = keysOrUrls.stream()
                    .map(this::extractKeyFromUrl)
                    .map(key -> ObjectIdentifier.builder().key(key).build())
                    .toList();
            
            Delete delete = Delete.builder()
                    .objects(objectsToDelete)
                    .build();
            
            DeleteObjectsRequest deleteObjectsRequest = DeleteObjectsRequest.builder()
                    .bucket(r2Config.getBucketName())
                    .delete(delete)
                    .build();
            
            s3Client.deleteObjects(deleteObjectsRequest);
            
            log.info("Successfully deleted {} files from R2", keysOrUrls.size());
            
        } catch (S3Exception e) {
            log.error("Failed to delete files from R2", e);
            throw new BadRequestException("Failed to delete files: " + e.getMessage());
        }
    }
    
    /**
     * Validate file type and size
     */
    private void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("File is required");
        }
        
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new BadRequestException("File size must not exceed 10MB");
        }
        
        String contentType = file.getContentType();
        if (contentType == null) {
            throw new BadRequestException("File content type is required");
        }
        
        boolean isValidType = isAllowedType(contentType);
        if (!isValidType) {
            throw new BadRequestException("File type not allowed. Supported types: images, videos, PDFs, Word documents");
        }
    }
    
    /**
     * Check if content type is allowed
     */
    private boolean isAllowedType(String contentType) {
        for (String type : ALLOWED_IMAGE_TYPES) {
            if (contentType.equals(type)) return true;
        }
        for (String type : ALLOWED_VIDEO_TYPES) {
            if (contentType.equals(type)) return true;
        }
        for (String type : ALLOWED_DOCUMENT_TYPES) {
            if (contentType.equals(type)) return true;
        }
        return false;
    }
    
    /**
     * Generate unique filename
     */
    private String generateUniqueFilename(String extension) {
        return UUID.randomUUID().toString() + (extension != null ? extension : "");
    }
    
    /**
     * Get file extension from filename
     */
    private String getFileExtension(String filename) {
        if (filename == null || !filename.contains(".")) {
            return "";
        }
        return filename.substring(filename.lastIndexOf("."));
    }
    
    /**
     * Extract key from URL or return as-is if already a key
     */
    private String extractKeyFromUrl(String keyOrUrl) {
        // If it's already a key/path (no protocol), return as-is
        if (!keyOrUrl.contains("://")) {
            return keyOrUrl;
        }
        
        // Extract key from URL
        // Format: https://{bucket}.{account}.r2.dev/{key}
        if (keyOrUrl.contains(".r2.dev/")) {
            return keyOrUrl.split(".r2.dev/")[1];
        }
        // If custom domain, extract path
        String[] parts = keyOrUrl.split("://");
        if (parts.length > 1 && parts[1].contains("/")) {
            return parts[1].substring(parts[1].indexOf("/") + 1);
        }
        return keyOrUrl;
    }
    
    /**
     * Generate public URL from object key
     * This method can be used by services to construct full URLs when needed
     */
    public String generatePublicUrl(String key) {
        // For Cloudflare R2, you can use custom domain or R2.dev subdomain
        // Format: https://{bucket-name}.{account-id}.r2.dev/{key}
        // Or custom domain: https://assets.yourdomain.com/{key}
        
        // Using R2 public URL pattern
        String accountId = extractAccountIdFromEndpoint();
        return String.format("https://%s.%s.r2.dev/%s", 
                r2Config.getBucketName(), accountId, key);
    }
    
    /**
     * Extract account ID from R2 endpoint
     */
    private String extractAccountIdFromEndpoint() {
        // Endpoint format: https://{account-id}.r2.cloudflarestorage.com
        String endpoint = r2Config.getEndpoint();
        if (endpoint.contains("://")) {
            String domain = endpoint.split("://")[1];
            if (domain.contains(".")) {
                return domain.split("\\.")[0];
            }
        }
        return "account";
    }
}
