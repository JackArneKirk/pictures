Face recognition workflow improvement plan for the photo app

Current state
- The app detects faces using Haar cascades from OpenCV (`haarcascade_frontalface_alt.xml`).
- Each detected face is cropped, resized to 112x112, converted to an image, and passed to a DJL PyTorch feature extractor.
- The extracted embedding is compared with saved person embeddings using cosine similarity.
- Matched faces are associated with a `Person` record and then tagged as a face location in the photo.

What is working
- The overall pipeline is conceptually sound: detection -> embedding -> similarity -> person assignment.
- Async processing is already in place for face detection, which is useful for handling multiple photos.
- The app can ingest uploaded images and attach a person tag once recognition succeeds.

Main problem
- Haar cascade detection is weak for real-world photography conditions, especially for darker skin tones, non-frontal faces, uneven lighting, and small/occluded faces.
- The app is feeding the recognition model a minimal crop without alignment or quality normalization, which reduces accuracy further.
- The embedding model is generic and likely not optimized for a Raspberry Pi workload or diverse portraits.
- Thresholds for candidate acceptance and final person match are hardcoded and not calibrated to the actual embedding model.

Proposed workflow changes
1. Replace the primary detector
- Use OpenCV DNN face detection as the default detector.
- Keep Haar/LBP as a fallback for low-resource or degraded environments.
- Prefer a detector that handles varied skin tones and non-frontal faces better than Haar cascades.

2. Add preprocessing before feature extraction
- Expand the crop with a margin around the face.
- Align the face using eye or landmark-based orientation if available.
- Apply contrast normalization (for example CLAHE or a simple histogram equalization approach).
- Normalize brightness and avoid feeding badly lit or distorted crops into the recognition model.
- Resize consistently to the model input size after alignment.

3. Use a more appropriate lightweight recognition model
- Prefer MobileFaceNet or a MobileNet-based ArcFace variant for Raspberry Pi constraints.
- If available, use quantized ONNX or TFLite implementations for lower CPU and memory overhead.
- Keep the current DJL model only as a fallback or secondary comparison model.

4. Improve matching logic
- Normalize embeddings before cosine similarity.
- Tune candidate and final thresholds with a real validation set.
- Avoid creating a new person on weak matches.
- Consider a two-step validation: coarse candidate shortlist, then high-confidence match against the candidate set.

5. Better async strategy
- The upload request should return as soon as the photo is stored and the response is generated; facial processing should continue in the background.
- This is the correct user experience for a photo app: the file lands in storage immediately, while recognition and tagging continue asynchronously.
- In the current implementation, the HTTP request is not intentionally blocked by face recognition, because the async task is started and the method returns immediately. That is the right direction.
- The weakness is that this is still a very naive async pattern: the app is essentially spawning CPU-heavy recognition work without a dedicated queue, back-pressure, or clear job lifecycle.
- On a Raspberry Pi, that can lead to a backlog of face-processing jobs, contention for CPU/GPU resources, and poor responsiveness when many images upload at once.
- A better approach is a dedicated async executor or job queue with bounded concurrency, per-image status tracking, and explicit handling for failed or slow jobs.
- Queue photo processing per image.
- Run detection, preprocessing, and embedding generation asynchronously.
- Optionally run more than one model in parallel only for ambiguous matches, not for every detected face.
- Keep the main path lightweight and fast for a Pi.
- Track photo status (`uploaded`, `processing`, `processed`, `failed`) so the UI can poll later for recognition completion instead of blocking the upload response.

6. Add quality gates
- Reject faces below a minimum confidence threshold.
- Reject extremely small or blurry detections.
- Do not assign a person if the best match is borderline and ambiguous.

Suggested model stack
- Detector: OpenCV DNN face detector
- Face alignment: lightweight landmark-based alignment if feasible
- Embedding model: MobileFaceNet or ArcFace MobileNet
- Fallback: the current DJL model, but only as a secondary check

Recommended end-state architecture
- Detect face with DNN detector
- Preprocess crop and align it
- Generate embedding with a lightweight RN or MobileNet-based recognition model
- Compare to stored Person embeddings with cosine similarity
- Require a calibrated confidence threshold before assigning identity
- Only create a new person when there is a sufficient confidence gap and face quality

Why this is likely better for the Pi
- OpenCV DNN is still reasonably efficient on a Pi and is more robust than Haar.
- MobileFaceNet/ArcFace MobileNet models are far more practical than large state-of-the-art models.
- Alignment and quality control reduce the number of bad embeddings, which matters more than throwing more models at every image.

Next practical experiment
- Keep the current code as a baseline.
- Swap in an OpenCV DNN detector and compare detection rate across a small diverse sample set.
- Run the same faces through MobileFaceNet or similar embeddings and calibrate thresholds.
- Measure recognition quality for darker skin tones separately to confirm improvement.

Status
- Steps 1, 2 and 3 have been implemented in the service layer as a first pass: DNN-first detection with Haar fallback, face crop expansion and preprocessing, and configurable recognition model selection with a fallback path.
- These changes are in place, but they have not yet been tested against a real validation dataset or a Raspberry Pi runtime.

Key takeaways
- The main weakness is not the matching concept; it is the detector and raw face crops.
- Better preprocessing and a more suitable lightweight recognition model will improve both fairness and accuracy more than adding more arbitrary thresholds.
- For a Raspberry Pi, the best route is a more robust but still lightweight pipeline rather than a state-of-the-art model stack.
