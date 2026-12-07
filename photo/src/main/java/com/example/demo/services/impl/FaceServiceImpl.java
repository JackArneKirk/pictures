package com.example.demo.services.impl;

import static com.example.demo.constant.Constant.LOG_PREFIX;

import java.awt.image.BufferedImage;
import java.awt.image.DataBufferByte;
import java.io.IOException;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.stream.Collectors;

import org.opencv.core.Core;
import org.opencv.core.Mat;
import org.opencv.core.MatOfDouble;
import org.opencv.core.MatOfRect;
import org.opencv.core.Rect;
import org.opencv.core.Scalar;
import org.opencv.core.Size;
import org.opencv.dnn.Dnn;
import org.opencv.dnn.Net;
import org.opencv.imgcodecs.Imgcodecs;
import org.opencv.imgproc.Imgproc;
import org.opencv.objdetect.CascadeClassifier;
import org.opencv.objdetect.FaceDetectorYN;
import org.opencv.objdetect.Objdetect;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import com.example.demo.model.Face;
import com.example.demo.model.Person;
import com.example.demo.model.Photo;
import com.example.demo.model.DTO.FaceTagDTO;
import com.example.demo.model.DTO.PersonEmbeddingDTO;
import com.example.demo.model.DTO.PersonMatchLikelihoodDTO;
import com.example.demo.repository.FaceRepository;
import com.example.demo.repository.PersonRepository;
import com.example.demo.services.FaceService;

import ai.djl.ModelException;
import ai.djl.inference.Predictor;
import ai.djl.modality.cv.Image;
import ai.djl.modality.cv.ImageFactory;
import ai.djl.modality.cv.translator.ImageFeatureExtractorFactory;
import ai.djl.repository.zoo.Criteria;
import ai.djl.repository.zoo.ZooModel;
import ai.djl.training.util.ProgressBar;
import ai.djl.translate.TranslateException;
import lombok.extern.slf4j.Slf4j;
import nu.pattern.OpenCV;

@Slf4j
@Service
public class FaceServiceImpl implements FaceService {

    private static final String CLASS_NAME = FaceServiceImpl.class.getSimpleName();

    @Value("${file.upload-dir}")
    private String rootFolderPath;

    @Value("${face.detection.model:}")
    private String faceDetectionModelPath;

    @Value("${face.detection.config:}")
    private String faceDetectionConfigPath;

    @Value("${face.recognition.model-url:https://resources.djl.ai/test-models/pytorch/face_feature.zip}")
    private String preferredRecognitionModelUrl;

    @Value("${face.recognition.model-name:face_feature}")
    private String recognitionModelName;

    @Value("${face.detection.confidence:0.35}")
    private double faceDetectionConfidence;

    private FaceRepository faceRepo;

    private PersonRepository personRepo;

    public FaceServiceImpl(FaceRepository faceRepo, PersonRepository personRepo) {
        this.faceRepo = faceRepo;
        this.personRepo = personRepo;
    }

    @Async
    @Override
    public CompletableFuture<List<FaceTagDTO>> detectFaces(Photo photo) {
        List<FaceTagDTO> facesToTag = new ArrayList<>();
        OpenCV.loadShared();
        Mat loadedImage = Imgcodecs.imread(rootFolderPath + "/" + photo.getFileName());
        log.info("{} -- {} Starting face detection for photo: {}", LOG_PREFIX, CLASS_NAME, photo.getFileName());
        if (loadedImage == null || loadedImage.empty()) {
            log.warn("{} -- {} Failed to read image for face detection: {}", LOG_PREFIX, CLASS_NAME,
                    photo.getFileName());
            return CompletableFuture.completedFuture(facesToTag);
        }
        log.info("{} -- {} Loaded image dimensions: {}x{}", LOG_PREFIX, CLASS_NAME, loadedImage.width(), loadedImage.height());

        List<Rect> facesDetected = detectFaces(loadedImage);
        log.info("{} -- {} Detected {} face candidates for image: {}", LOG_PREFIX, CLASS_NAME,
                facesDetected.size(), photo.getFileName());

        for (Rect face : facesDetected) {
            Rect paddedFace = expandFaceRect(face, loadedImage.width(), loadedImage.height());
            log.info("{} -- {} Processing face candidate: x={} y={} w={} h={}", LOG_PREFIX, CLASS_NAME,
                    paddedFace.x, paddedFace.y, paddedFace.width, paddedFace.height);
            Mat faceImage = new Mat(loadedImage, paddedFace);
            Mat preprocessedFace = preprocessFace(faceImage);
            BufferedImage croppedImage = createBufferedImage(preprocessedFace);
            Face newFace = createEmbedding(croppedImage, photo);
            if (newFace != null) {
                Optional<Person> personOptional = matchFaceToPerson(newFace);
                personOptional.ifPresent(p -> {
                    FaceTagDTO faceTag = new FaceTagDTO();
                    faceTag.setId(p.getId());
                    faceTag.setXNorm((float) paddedFace.x / loadedImage.width());
                    faceTag.setYNorm((float) paddedFace.y / loadedImage.height());
                    facesToTag.add(faceTag);
                });
            }
        }
        log.info("FACES TO TAG: {}", facesToTag.size());
        return CompletableFuture.completedFuture(facesToTag);
    }

    @Override
    public void createEmbedding(Photo photo) {
        try {
            ImageFactory factory = ImageFactory.getInstance();
            Image image = factory.fromFile(Paths.get(rootFolderPath + "/" + photo.getFileName()));
            float[] features = extractFeatures(image);
            List<String> featuresObj = new ArrayList<String>();
            for (float f : features) {
                featuresObj.add(String.valueOf(f));
            }
            log.info("{} -- {} embedding: " + String.join(", ", featuresObj));
        } catch (IOException | ModelException | TranslateException e) {

        }
    }

    @Override
    public float compareSimilarity(long face1ID, long face2ID) {
        Optional<Face> face1 = faceRepo.findById(face1ID);
        Optional<Face> face2 = faceRepo.findById(face2ID);
        if (face1.isPresent() && face2.isPresent()) {
            float similarity = calculSimilar(face1.get().getEmbedding(), face2.get().getEmbedding());
            log.info("face1 and face2 share {} similarity.", similarity);
            return similarity;
        }
        return 0.0f;
    }

    @Override
    public float compareSimilarity(Face face1, Face face2) {
        float similarity = calculSimilar(face1.getEmbedding(), face2.getEmbedding());
        log.info("face1 and face2 share {} similarity.", similarity);
        return similarity;
    }

    @Override
    public Optional<Person> findPerson(long id) {
        return personRepo.findById(id);
    }

    private float[] extractFeatures(Image img)
            throws IOException, ModelException, TranslateException {
        log.info("{} -- {} Using recognition model URL: {} and name: {}", LOG_PREFIX, CLASS_NAME,
            resolveRecognitionModelUrl(), resolveRecognitionModelName());
        img.getWrappedImage();

        List<Float> mean = Arrays.asList(
                127.5f / 255.0f,
                127.5f / 255.0f,
                127.5f / 255.0f,
                128.0f / 255.0f,
                128.0f / 255.0f,
                128.0f / 255.0f);
        String normalize = mean.stream().map(Object::toString).collect(Collectors.joining(","));

        Criteria<Image, float[]> criteria = Criteria.builder()
                .setTypes(Image.class, float[].class)
                .optModelUrls(resolveRecognitionModelUrl())
                .optModelName(resolveRecognitionModelName())
                .optArgument("normalize", normalize)
                .optTranslatorFactory(new ImageFeatureExtractorFactory())
                .optProgress(new ProgressBar())
                .optEngine("PyTorch")
                .build();

        try (ZooModel<Image, float[]> model = criteria.loadModel()) {
            Predictor<Image, float[]> predictor = model.newPredictor();
            return predictor.predict(img);
        }
    }

    private List<Rect> detectFaces(Mat image) {
        List<Rect> yuNetFaces = detectFacesWithYuNet(image);
        if (!yuNetFaces.isEmpty()) {
            log.info("{} -- {} Using YuNet candidates: {}", LOG_PREFIX, CLASS_NAME, yuNetFaces.size());
            return yuNetFaces;
        }

        List<Rect> dnnFaces = detectFacesWithDnn(image);
        if (!dnnFaces.isEmpty()) {
            if (dnnFaces.size() == 2) {
                List<Rect> combinedFaces = new ArrayList<>();
                List<Rect> recoveryFaces = detectFacesWithHaar(image);
                combinedFaces.addAll(dnnFaces);
                combinedFaces.addAll(recoveryFaces);
                List<Rect> suppressed = suppressOverlappingFaces(combinedFaces);
                log.info("{} -- {} SSD+Haar recovery retained {} candidates", LOG_PREFIX, CLASS_NAME, suppressed.size());
                return suppressed;
            }
            log.info("{} -- {} Using SSD candidates: {}", LOG_PREFIX, CLASS_NAME, dnnFaces.size());
            return dnnFaces;
        }

        List<Rect> haarFaces = detectFacesWithHaar(image);
        log.info("{} -- {} Using Haar fallback candidates: {}", LOG_PREFIX, CLASS_NAME, haarFaces.size());
        return suppressOverlappingFaces(haarFaces);
    }

    private List<Rect> detectFacesWithYuNet(Mat image) {
        var resource = FaceServiceImpl.class.getClassLoader()
                .getResource("models/faces/face_detection_yunet_2023mar.onnx");
        if (resource == null) {
            log.warn("{} -- {} YuNet model resource is unavailable", LOG_PREFIX, CLASS_NAME);
            return Collections.emptyList();
        }

        Mat detectionImage = resizeForDetection(image, 1600);
        try {
            String modelPath;
            try {
                modelPath = Paths.get(resource.toURI()).toString();
            } catch (Exception e) {
                modelPath = resource.getFile();
            }

            FaceDetectorYN detector = FaceDetectorYN.create(
                    modelPath,
                    "",
                    new Size(detectionImage.cols(), detectionImage.rows()),
                    0.05f,
                    0.35f,
                    10000);
            Mat faces = new Mat();
            detector.detect(detectionImage, faces);

            List<Rect> detected = new ArrayList<>();
            double scaleX = (double) image.cols() / detectionImage.cols();
            double scaleY = (double) image.rows() / detectionImage.rows();
            for (int i = 0; i < faces.rows(); i++) {
                double[] values = faces.get(i, 0);
                if (values == null || values.length < 5) {
                    continue;
                }
                float confidence = (float) values[14];
                if (confidence < 0.05f) {
                    continue;
                }
                int x = (int) Math.max(0, Math.round(values[0] * scaleX));
                int y = (int) Math.max(0, Math.round(values[1] * scaleY));
                int width = (int) Math.max(1, Math.round(values[2] * scaleX));
                int height = (int) Math.max(1, Math.round(values[3] * scaleY));
                width = Math.min(width, image.cols() - x);
                height = Math.min(height, image.rows() - y);
                if (width >= 24 && height >= 24) {
                    detected.add(new Rect(x, y, width, height));
                }
            }

            log.info("{} -- {} YuNet detector found {} candidates", LOG_PREFIX, CLASS_NAME, detected.size());
            return detected;
        } catch (Exception e) {
            log.warn("{} -- {} YuNet face detector failed: {}", LOG_PREFIX, CLASS_NAME, e.getMessage());
            return Collections.emptyList();
        }
    }

    private List<Rect> detectFacesWithDnn(Mat image) {
        String detectionModelPath = resolveDetectorModelPath(faceDetectionModelPath, "models/faces/res10_300x300_ssd_iter_140000.caffemodel");
        String detectionConfigPath = resolveDetectorModelPath(faceDetectionConfigPath, "models/faces/deploy.prototxt");
        if (detectionModelPath == null || detectionConfigPath == null) {
            return Collections.emptyList();
        }

        try {
                log.info("{} -- {} Loading DNN detector from config={} model={}", LOG_PREFIX, CLASS_NAME, detectionConfigPath, detectionModelPath);
                Net net = Dnn.readNetFromCaffe(detectionConfigPath, detectionModelPath);
                // Use the standard mean values (104,117,123) for the res10 SSD model.
                Mat inputBlob = Dnn.blobFromImage(image,
                    1.0,
                    new Size(300, 300),
                    new Scalar(104.0, 117.0, 123.0),
                    false,
                    false);
            net.setInput(inputBlob);
            Mat detections = net.forward();
                log.info("{} -- {} DNN forward() produced total={} rows={} cols={} channels={}", LOG_PREFIX, CLASS_NAME, detections.total(), detections.rows(), detections.cols(), detections.channels());
            List<Rect> faces = new ArrayList<>();
            List<Double> faceConfidences = new ArrayList<>();

            // DNN returns a 4D matrix with shape [1, 1, N, 7]. Reshape to N x 7 for iteration.
            try {
                int detectionCount = detections.size(2);
                log.info("{} -- {} DNN output dimensions count={}", LOG_PREFIX, CLASS_NAME, detectionCount);
                Mat reshaped = detections.reshape(1, detectionCount);
                for (int i = 0; i < reshaped.rows(); i++) {
                    double[] values = new double[7];
                    boolean complete = true;
                    for (int j = 0; j < 7; j++) {
                        double[] scalar = reshaped.get(i, j);
                        if (scalar == null || scalar.length == 0) {
                            complete = false;
                            break;
                        }
                        values[j] = scalar[0];
                    }
                    if (!complete) {
                        continue;
                    }
                    double confidence = values[2];
                    if (confidence < faceDetectionConfidence) {
                        continue;
                    }
                    double x1 = values[3] * image.cols();
                    double y1 = values[4] * image.rows();
                    double x2 = values[5] * image.cols();
                    double y2 = values[6] * image.rows();
                    int x = (int) Math.max(0, Math.round(x1));
                    int y = (int) Math.max(0, Math.round(y1));
                    int width = (int) Math.max(1, Math.round(x2 - x1));
                    int height = (int) Math.max(1, Math.round(y2 - y1));
                    width = Math.min(width, image.cols() - x);
                    height = Math.min(height, image.rows() - y);
                    if (width >= 24 && height >= 24
                            && width * height >= image.width() * image.height() * 0.001d) {
                        log.info("{} -- {} DNN candidate confidence={} rect={}x{}x{}x{}", LOG_PREFIX,
                                CLASS_NAME, confidence, x, y, width, height);
                        faces.add(new Rect(x, y, width, height));
                        faceConfidences.add(confidence);
                    }
                }
            } catch (Exception parseError) {
                log.warn("{} -- {} Unable to parse DNN detections: {}", LOG_PREFIX, CLASS_NAME, parseError.getMessage());
            }
            if (!faces.isEmpty()) {
                double largestArea = faces.stream().mapToDouble(Rect::area).max().orElse(0.0d);
                for (int i = faces.size() - 1; i >= 0; i--) {
                    if (faceConfidences.get(i) < 0.95d
                            && faces.get(i).area() < largestArea * 0.15d) {
                        faces.remove(i);
                        faceConfidences.remove(i);
                    }
                }
            }
            log.info("{} -- {} DNN detector found {} candidates", LOG_PREFIX, CLASS_NAME, faces.size());
            List<Rect> suppressed = suppressOverlappingFaces(faces);
            log.info("{} -- {} DNN detector retained {} candidates after NMS", LOG_PREFIX, CLASS_NAME, suppressed.size());
            return suppressed;
        } catch (Exception e) {
            log.warn("{} -- {} Failed to load DNN face detector; falling back to Haar cascade. Error: {}",
                    LOG_PREFIX, CLASS_NAME, e.getMessage());
            return Collections.emptyList();
        }
    }

    private List<Rect> detectFacesWithHaar(Mat image) {
        MatOfRect facesDetected = new MatOfRect();
        CascadeClassifier classifier = new CascadeClassifier();
        // Use a smaller relative min face size for large images (e.g., 2% of image height) so faces are not missed.
        int minFaceSize = Math.max(24, Math.round(image.rows() * 0.02f));
        String filename = FaceServiceImpl.class.getClassLoader()
                .getResource("haarcascades/haarcascade_frontalface_alt.xml").getFile();
        classifier.load(filename);

        // Convert to grayscale for Haar detection and run at a smaller scale to improve performance on large images.
        Mat gray = new Mat();
        Imgproc.cvtColor(image, gray, Imgproc.COLOR_BGR2GRAY);
        Mat small = new Mat();
        double scale = 1.0;
        if (image.rows() > 800) {
            scale = 800.0 / image.rows();
            Imgproc.resize(gray, small, new Size(), scale, scale, Imgproc.INTER_LINEAR);
        } else {
            small = gray;
        }

        classifier.detectMultiScale(small,
                facesDetected,
                1.1,
                3,
                Objdetect.CASCADE_SCALE_IMAGE,
                new Size(minFaceSize * scale, minFaceSize * scale),
                new Size());

        List<Rect> detected = new ArrayList<>();
        for (Rect r : facesDetected.toArray()) {
            // map back to original image coordinates if we scaled
            int x = (int) Math.round(r.x / scale);
            int y = (int) Math.round(r.y / scale);
            int w = (int) Math.round(r.width / scale);
            int h = (int) Math.round(r.height / scale);
            detected.add(new Rect(x, y, w, h));
        }
        log.info("{} -- {} Haar cascade found {} candidates", LOG_PREFIX, CLASS_NAME, detected.size());
        return detected;
    }

    private Rect expandFaceRect(Rect face, int imageWidth, int imageHeight) {
        int paddingX = Math.max(10, face.width / 5);
        int paddingY = Math.max(10, face.height / 5);
        int x = Math.max(0, face.x - paddingX);
        int y = Math.max(0, face.y - paddingY);
        int width = Math.min(imageWidth - x, face.width + (paddingX * 2));
        int height = Math.min(imageHeight - y, face.height + (paddingY * 2));
        return new Rect(x, y, width, height);
    }

    private Mat preprocessFace(Mat faceImage) {
        log.info("{} -- {} Preprocessing face crop: {}x{}", LOG_PREFIX, CLASS_NAME, faceImage.width(), faceImage.height());
        Mat grayscale = new Mat();
        Imgproc.cvtColor(faceImage, grayscale, Imgproc.COLOR_BGR2GRAY);
        Imgproc.equalizeHist(grayscale, grayscale);

        Mat colourImage = new Mat();
        Imgproc.cvtColor(grayscale, colourImage, Imgproc.COLOR_GRAY2BGR);
        Imgproc.resize(colourImage, colourImage, new Size(112, 112));
        log.info("{} -- {} Preprocessed face to 112x112", LOG_PREFIX, CLASS_NAME);
        return colourImage;
    }

    private String resolveDetectorModelPath(String configuredPath, String defaultResourcePath) {
        if (configuredPath != null && !configuredPath.isBlank()) {
            if (configuredPath.startsWith("classpath:")) {
                String resourcePath = configuredPath.replace("classpath:", "");
                var resource = FaceServiceImpl.class.getClassLoader().getResource(resourcePath);
                if (resource != null) {
                    try {
                        return Paths.get(resource.toURI()).toString();
                    } catch (Exception e) {
                        log.warn("{} -- {} Unable to resolve classpath model path {}. Falling back to filesystem.",
                                LOG_PREFIX, CLASS_NAME, configuredPath);
                    }
                }
            }
            if (java.nio.file.Files.exists(java.nio.file.Paths.get(configuredPath))) {
                return configuredPath;
            }
        }

        var fallback = FaceServiceImpl.class.getClassLoader().getResource(defaultResourcePath);
        if (fallback != null) {
            try {
                return Paths.get(fallback.toURI()).toString();
            } catch (Exception e) {
                log.warn("{} -- {} Unable to resolve default model resource: {}", LOG_PREFIX, CLASS_NAME,
                        defaultResourcePath);
            }
        }
        return null;
    }

    private String resolveRecognitionModelUrl() {
        return preferredRecognitionModelUrl == null || preferredRecognitionModelUrl.isBlank()
                ? "https://resources.djl.ai/test-models/pytorch/face_feature.zip"
                : preferredRecognitionModelUrl;
    }

    private String resolveRecognitionModelName() {
        return recognitionModelName == null || recognitionModelName.isBlank()
                ? "face_feature"
                : recognitionModelName;
    }

    private BufferedImage createBufferedImage(Mat mat) {
        Mat rgb = new Mat();
        Imgproc.cvtColor(mat, rgb, Imgproc.COLOR_BGR2RGB);

        int width = rgb.width();
        int height = rgb.height();
        int channels = rgb.channels();

        byte[] source = new byte[width * height * channels];
        rgb.get(0, 0, source);

        BufferedImage image = new BufferedImage(
                width,
                height,
                BufferedImage.TYPE_3BYTE_BGR);

        byte[] target = ((DataBufferByte) image.getRaster().getDataBuffer()).getData();
        System.arraycopy(source, 0, target, 0, source.length);

        return image;
    }

    private Face createEmbedding(BufferedImage image, Photo photo) {
        try {
            Image djlImage = ImageFactory.getInstance().fromImage(image);
            float[] features = extractFeatures(djlImage);
            Face face = new Face();
            face.setPhoto(photo);
            face.setEmbedding(features);
            faceRepo.save(face);
            log.info("{} -- {} Saved face embedding for photo {} (embedding length={})", LOG_PREFIX, CLASS_NAME, photo.getFileName(), features != null ? features.length : 0);
            return face;

        } catch (IOException | ModelException | TranslateException e) {
            log.error("{} -- {} Error extracting features: {}, {}", LOG_PREFIX, CLASS_NAME,
                    e.getClass().getSimpleName(), e.getLocalizedMessage());
            return null;
        }
    }

    private float calculSimilar(float[] feature1, float[] feature2) {
        float ret = 0.0f;
        float mod1 = 0.0f;
        float mod2 = 0.0f;
        int length = feature1.length;
        for (int i = 0; i < length; ++i) {
            ret += feature1[i] * feature2[i];
            mod1 += feature1[i] * feature1[i];
            mod2 += feature2[i] * feature2[i];
        }
        return (float) ((ret / Math.sqrt(mod1) / Math.sqrt(mod2) + 1) / 2.0f);
    }

    private Optional<Person> matchFaceToPerson(Face faceToMatch) {
        List<PersonEmbeddingDTO> people = personRepo.getIDsAndEmbeddings();
        Optional<Person> personOptional = Optional.empty();
        if (people == null) {
            log.error("{} -- {} null return", LOG_PREFIX, CLASS_NAME);
            return personOptional;
        }
        List<PersonMatchLikelihoodDTO> candidates = getCandidatePeople(faceToMatch, people);
        if (candidates.isEmpty()) {
            createAndSetNewPerson(faceToMatch);
        } else {
            Optional<PersonMatchLikelihoodDTO> topCandidate = getTopCandidate(faceToMatch, candidates);
            if (topCandidate.isPresent()) {
                Person personToSet = personRepo.findById(topCandidate.get().getId()).orElseThrow();
                faceToMatch.setPerson(personToSet);
                personOptional = Optional.of(personToSet);
            } else {
                createAndSetNewPerson(faceToMatch);
            }
        }
        faceRepo.save(faceToMatch);
        return personOptional;
    }

    private Optional<PersonMatchLikelihoodDTO> getTopCandidate(Face faceToMatch,
            List<PersonMatchLikelihoodDTO> candidates) {
        return candidates.stream()
                .map(candidate -> new PersonMatchLikelihoodDTO(candidate.getId(),
                        performHighIntensityMatching(candidate.getId(), faceToMatch.getEmbedding())))
                .filter(matchCandidate -> matchCandidate.getFaceMatch() > 0.7) // TODO - 0.7 is arbitrary
                .sorted()
                .findFirst();
    }

    private List<PersonMatchLikelihoodDTO> getCandidatePeople(Face faceToMatch, List<PersonEmbeddingDTO> people) {
        return people.stream()
                .map(person -> new PersonMatchLikelihoodDTO(person.getId(),
                        calculSimilar(person.getCentralEmbedding(), faceToMatch.getEmbedding())))
                .filter(matchProbability -> matchProbability.getFaceMatch() > 0.5f) // TODO - 0.5f is arbitrary - will
                                                                                    // need something cleverer
                .collect(Collectors.toList());
    }

    private float performHighIntensityMatching(long personID, float[] embeddingToCheck) {
        List<float[]> faceVectors = faceRepo.findEmbeddingsByPerson(personID);
        if (faceVectors == null || faceVectors.isEmpty()) {
            log.warn("person contains no face vectors");
            return 0;
        }
        float match = 0;
        for (float[] embedding : faceVectors) {
            match += calculSimilar(embedding, embeddingToCheck);
        }
        return match / faceVectors.size();
    }

    private void createAndSetNewPerson(Face faceToMatch) {
        Person personToAdd = new Person();
        personToAdd.setAggregateEmbedding(faceToMatch.getEmbedding());
        personRepo.save(personToAdd);
        faceToMatch.setPerson(personToAdd);
    }

    @Override
    public void setName(long id, String name) {
        Optional<Person> person = personRepo.findById(id);
        person.ifPresent(p -> {
            p.setName(name);
            personRepo.save(p);
        });
    }

    private List<Rect> suppressOverlappingFaces(List<Rect> candidates) {
        if (candidates.size() < 2) {
            return candidates;
        }

        double largestArea = candidates.stream().mapToDouble(Rect::area).max().orElse(0.0d);
        List<Rect> filtered = new ArrayList<>();
        for (Rect candidate : candidates) {
            if (candidate.area() >= largestArea * 0.12d) {
                filtered.add(candidate);
            }
        }

        List<Rect> ordered = new ArrayList<>(filtered);
        ordered.sort((left, right) -> Double.compare(right.area(), left.area()));
        List<Rect> accepted = new ArrayList<>();

        for (Rect candidate : ordered) {
            boolean overlapsAcceptedFace = false;
            for (Rect existing : accepted) {
                int x1 = Math.max(candidate.x, existing.x);
                int y1 = Math.max(candidate.y, existing.y);
                int x2 = Math.min(candidate.x + candidate.width, existing.x + existing.width);
                int y2 = Math.min(candidate.y + candidate.height, existing.y + existing.height);
                int intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
                double union = candidate.area() + existing.area() - intersection;
                double iou = union > 0 ? (double) intersection / union : 0.0d;
                if (iou > 0.35d) {
                    overlapsAcceptedFace = true;
                    break;
                }
            }
            if (!overlapsAcceptedFace) {
                accepted.add(candidate);
            }
        }
        return accepted;
    }

    private Mat resizeForDetection(Mat image, int longestSide) {
        int width = image.cols();
        int height = image.rows();
        int longest = Math.max(width, height);
        if (longest <= longestSide) {
            return image;
        }

        double scale = (double) longestSide / longest;
        Mat resized = new Mat();
        Imgproc.resize(image, resized, new Size(), scale, scale, Imgproc.INTER_AREA);
        return resized;
    }
}
