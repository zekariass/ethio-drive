package com.habeshadrive.theorytest.module.support.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Iterator;
import java.util.List;
import java.util.concurrent.Semaphore;

/**
 * Turns an uploaded PNG or JPEG into the JPEG that is kept. Drawing it again drops whatever else was in the file
 * (the camera's location among it) and limits its size.
 */
public final class IssuePictures {

    static final int MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
    static final int MAX_EDGE = 2000;
    private static final long MAX_PIXELS = 40_000_000L;
    private static final float QUALITY = 0.85f;
    /** Decoding takes a lot of memory and visitors can upload, so only a few run at once. */
    private static final Semaphore DECODING = new Semaphore(2);

    private IssuePictures() {
    }

    public record Picture(byte[] jpeg, int width, int height) {
    }

    /** The bytes of the uploaded files. */
    public static List<byte[]> read(List<MultipartFile> files) {
        return files.stream().filter(f -> !f.isEmpty()).map(f -> {
            if (f.getSize() > MAX_UPLOAD_BYTES) {
                throw tooLarge();
            }
            try {
                return f.getBytes();
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }).toList();
    }

    static Picture prepare(byte[] data) {
        if (data.length > MAX_UPLOAD_BYTES) {
            throw tooLarge();
        }
        DECODING.acquireUninterruptibly();
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) {
                throw unreadable();
            }
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName();
                if (!"png".equalsIgnoreCase(format) && !"jpeg".equalsIgnoreCase(format)) {
                    throw unreadable();
                }
                reader.setInput(in);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                if ((long) width * height > MAX_PIXELS) {
                    throw tooLarge();
                }
                ImageReadParam param = reader.getDefaultReadParam();
                int step = Math.max(1, Math.max(width, height) / (MAX_EDGE * 2));
                param.setSourceSubsampling(step, step, 0, 0);
                return encode(redraw(reader.read(0, param), orientation(data)));
            } finally {
                reader.dispose();
            }
        } catch (BadRequestException e) {
            throw e;
        } catch (IOException | RuntimeException e) { // a damaged file makes the decoder throw either
            throw unreadable();
        } finally {
            DECODING.release();
        }
    }

    /** Scaled down to MAX_EDGE, turned the way the camera held it, on white where the source is transparent. */
    private static BufferedImage redraw(BufferedImage source, int orientation) {
        double scale = Math.min(1.0, (double) MAX_EDGE / Math.max(source.getWidth(), source.getHeight()));
        int w = Math.max(1, (int) Math.round(source.getWidth() * scale));
        int h = Math.max(1, (int) Math.round(source.getHeight() * scale));
        boolean turned = orientation >= 5;
        BufferedImage out = new BufferedImage(turned ? h : w, turned ? w : h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        g.setColor(Color.WHITE);
        g.fillRect(0, 0, out.getWidth(), out.getHeight());
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        AffineTransform at = switch (orientation) {
            case 2 -> new AffineTransform(-1, 0, 0, 1, w, 0);
            case 3 -> new AffineTransform(-1, 0, 0, -1, w, h);
            case 4 -> new AffineTransform(1, 0, 0, -1, 0, h);
            case 5 -> new AffineTransform(0, 1, 1, 0, 0, 0);
            case 6 -> new AffineTransform(0, 1, -1, 0, h, 0);
            case 7 -> new AffineTransform(0, -1, -1, 0, h, w);
            case 8 -> new AffineTransform(0, -1, 1, 0, 0, w);
            default -> new AffineTransform();
        };
        g.transform(at);
        g.drawImage(source, 0, 0, w, h, null);
        g.dispose();
        return out;
    }

    private static Picture encode(BufferedImage image) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ImageOutputStream out = ImageIO.createImageOutputStream(bytes)) {
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(QUALITY);
            writer.setOutput(out);
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return new Picture(bytes.toByteArray(), image.getWidth(), image.getHeight());
    }

    /** The EXIF orientation (1 to 8) of a JPEG; 1 when it says nothing. */
    static int orientation(byte[] d) {
        if (d.length < 4 || (d[0] & 0xFF) != 0xFF || (d[1] & 0xFF) != 0xD8) {
            return 1;
        }
        int at = 2;
        while (at + 4 <= d.length && (d[at] & 0xFF) == 0xFF) {
            int marker = d[at + 1] & 0xFF;
            int length = (d[at + 2] & 0xFF) << 8 | (d[at + 3] & 0xFF);
            if (marker == 0xDA) { // the picture data starts
                break;
            }
            int tiff = at + 10; // after marker, length and "Exif\0\0"
            if (marker == 0xE1 && tiff + 8 <= d.length && d[at + 4] == 'E' && d[at + 5] == 'x') {
                boolean little = d[tiff] == 'I';
                int ifd = tiff + number(d, tiff + 4, 4, little);
                if (ifd < tiff || ifd + 2 > d.length) {
                    return 1;
                }
                int entries = number(d, ifd, 2, little);
                for (int i = 0; i < entries; i++) {
                    int entry = ifd + 2 + i * 12;
                    if (entry + 12 > d.length) {
                        break;
                    }
                    if (number(d, entry, 2, little) == 0x0112) {
                        int value = number(d, entry + 8, 2, little);
                        return value >= 1 && value <= 8 ? value : 1;
                    }
                }
                return 1;
            }
            at += 2 + length;
        }
        return 1;
    }

    private static int number(byte[] d, int at, int size, boolean little) {
        int value = 0;
        for (int i = 0; i < size; i++) {
            value = value << 8 | (d[at + (little ? size - 1 - i : i)] & 0xFF);
        }
        return value;
    }

    private static BadRequestException unreadable() {
        return new BadRequestException("This is not a PNG or JPEG picture we can read.");
    }

    private static BadRequestException tooLarge() {
        return new BadRequestException("The picture is too large. Use one under 8 MB.");
    }
}
