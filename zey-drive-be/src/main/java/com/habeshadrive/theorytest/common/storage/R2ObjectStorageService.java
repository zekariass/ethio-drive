package com.habeshadrive.theorytest.common.storage;

import com.habeshadrive.theorytest.config.CloudflareR2Config;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.util.Optional;

/** Cloudflare R2 (S3 API) storage, using the existing {@link CloudflareR2Config} client. */
@Service
@RequiredArgsConstructor
@ConditionalOnProperty(name = "storage.provider", havingValue = "r2")
public class R2ObjectStorageService implements StorageService {

    private final S3Client s3Client;
    private final CloudflareR2Config r2Config;
    private final StorageProperties properties;

    @Override
    public String provider() {
        return "r2";
    }

    @Override
    public void put(String key, byte[] data, String contentType) {
        s3Client.putObject(PutObjectRequest.builder().bucket(r2Config.getBucketName()).key(key)
                .contentType(contentType).contentLength((long) data.length).build(), RequestBody.fromBytes(data));
    }

    @Override
    public Optional<byte[]> get(String key) {
        try {
            return Optional.of(s3Client.getObjectAsBytes(GetObjectRequest.builder()
                    .bucket(r2Config.getBucketName()).key(key).build()).asByteArray());
        } catch (NoSuchKeyException e) {
            return Optional.empty();
        }
    }

    @Override
    public boolean exists(String key) {
        try {
            s3Client.headObject(HeadObjectRequest.builder().bucket(r2Config.getBucketName()).key(key).build());
            return true;
        } catch (NoSuchKeyException e) {
            return false;
        } catch (S3Exception e) {
            if (e.statusCode() == 404) {
                return false;
            }
            throw e;
        }
    }

    @Override
    public void delete(String key) {
        s3Client.deleteObject(DeleteObjectRequest.builder().bucket(r2Config.getBucketName()).key(key).build());
    }

    @Override
    public String publicUrl(String key) {
        String base = properties.getPublicBaseUrl();
        if (base == null || base.isBlank()) {
            return null;
        }
        return base.replaceAll("/+$", "") + "/" + key;
    }
}
