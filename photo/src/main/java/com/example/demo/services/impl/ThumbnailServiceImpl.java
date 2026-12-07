package com.example.demo.services.impl;

import java.io.File;
import java.io.IOException;

import javax.imageio.ImageIO;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import static com.example.demo.constant.Constant.LOG_PREFIX;

import java.awt.Graphics2D;
import java.awt.Image;
import java.awt.RenderingHints;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;

import com.drew.imaging.ImageMetadataReader;
import com.drew.imaging.ImageProcessingException;
import com.drew.metadata.Directory;
import com.drew.metadata.Metadata;
import com.drew.metadata.MetadataException;
import com.drew.metadata.exif.ExifIFD0Directory;
import com.example.demo.model.Photo;
import com.example.demo.repository.PhotoRepository;
import com.example.demo.services.ThumbnailService;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class ThumbnailServiceImpl implements ThumbnailService {

    private final String CLASS_NAME = ThumbnailServiceImpl.class.getSimpleName();

    private PhotoRepository repo;

    @Value("${thumbnail.suffix}")
    private String thumbnailSuffix;

    @Value("${thumbnail.width}")
    private int thumbnailWidth;

    @Value("${thumbnail.height}")
    private int thumbnailHeight;

    @Value("${file.upload-dir}")
    private String rootFolderPath;

    public ThumbnailServiceImpl(PhotoRepository repo) {
        this.repo = repo;
    }

    @Async
    @Override
    public void createThumbnail(Photo photo) {
        String imagePath = photo.getFileName();
        try {
            if(!imagePath.contains(".")){
                log.warn("{} -- {} File does not contain an ext, could not create thumbnail.", LOG_PREFIX, CLASS_NAME);
                return;
            }

            String fileName = imagePath.split("\\.")[0];
            String fileExt = imagePath.split("\\.")[1];
            String filePath = rootFolderPath + "/" + imagePath;
            String thumbnailPath = rootFolderPath + "/" + fileName + thumbnailSuffix + "." + fileExt;

            File f = new File(filePath);
            File thumbnailFile = new File(thumbnailPath);
            BufferedImage source = ImageIO.read(f);
            int orientation = readExifOrientation(f);
            BufferedImage corrected = applyExifOrientation(source, orientation);
            Image image = corrected;
            BufferedImage buffer = new BufferedImage(thumbnailWidth, thumbnailHeight, BufferedImage.TYPE_INT_RGB);
            float width = buffer.getWidth();
            float height = buffer.getHeight();
            int scaledSize = Math.round(width > height ? width / height : height / width) * thumbnailWidth;
            buffer.createGraphics().drawImage(image.getScaledInstance(width > height ?  thumbnailWidth : scaledSize,  height > width ? thumbnailHeight : scaledSize, Image.SCALE_SMOOTH),0,0,null);
            log.info("Photo ID: {}. Creating thumbnail: {}", photo.getId(), thumbnailPath);
            photo.setThumbnailPath(fileName + thumbnailSuffix + "." + fileExt);
            ImageIO.write(buffer, fileExt, thumbnailFile);
            repo.save(photo);
        } catch (IOException e) {
            log.error("{} -- {} Error reading/writing thumbnail image: {}", LOG_PREFIX, CLASS_NAME, e.getMessage());
        }
    }

    private int readExifOrientation(File imageFile) {
        try {
            Metadata metadata = ImageMetadataReader.readMetadata(imageFile);
            Directory directory = metadata.getFirstDirectoryOfType(ExifIFD0Directory.class);
            if (directory != null && directory.containsTag(ExifIFD0Directory.TAG_ORIENTATION)) {
                return directory.getInt(ExifIFD0Directory.TAG_ORIENTATION);
            }
        } catch (ImageProcessingException | IOException | MetadataException e) {
            log.debug("{} -- {} Could not read image orientation metadata for {}: {}", LOG_PREFIX, CLASS_NAME, imageFile.getName(), e.getMessage());
        }
        return 1;
    }

    public static BufferedImage applyExifOrientation(BufferedImage source, int orientation) {
        if (source == null || orientation <= 1 || orientation > 8) {
            return source;
        }

        int width = source.getWidth();
        int height = source.getHeight();
        int type = source.getType() == 0 ? BufferedImage.TYPE_INT_RGB : source.getType();

        switch (orientation) {
            case 2 -> {
                BufferedImage transformed = new BufferedImage(width, height, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(x, y, source.getRGB(width - 1 - x, y));
                    }
                }
                return transformed;
            }
            case 3 -> {
                BufferedImage transformed = new BufferedImage(width, height, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(x, y, source.getRGB(width - 1 - x, height - 1 - y));
                    }
                }
                return transformed;
            }
            case 4 -> {
                BufferedImage transformed = new BufferedImage(width, height, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(x, y, source.getRGB(x, height - 1 - y));
                    }
                }
                return transformed;
            }
            case 5 -> {
                BufferedImage transformed = new BufferedImage(height, width, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(y, x, source.getRGB(x, y));
                    }
                }
                return transformed;
            }
            case 6 -> {
                BufferedImage transformed = new BufferedImage(height, width, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(height - 1 - y, x, source.getRGB(x, y));
                    }
                }
                return transformed;
            }
            case 7 -> {
                BufferedImage transformed = new BufferedImage(height, width, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(y, width - 1 - x, source.getRGB(x, y));
                    }
                }
                return transformed;
            }
            case 8 -> {
                BufferedImage transformed = new BufferedImage(height, width, type);
                for (int y = 0; y < height; y++) {
                    for (int x = 0; x < width; x++) {
                        transformed.setRGB(y, width - 1 - x, source.getRGB(x, y));
                    }
                }
                return transformed;
            }
            default -> {
                return source;
            }
        }
    }

}
