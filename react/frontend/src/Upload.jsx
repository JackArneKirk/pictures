import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

//react component to upload images to the backend server
const MAX_REQUEST_SIZE = 20 * 1024 * 1024; // 10 MB in bytes
const SAFETY_MARGIN = 0.9; // Use 90% of limit to account for metadata/overhead

export default function Upload(token) {
    const navigate = useNavigate();
    const [files, setFiles] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [message, setMessage] = useState('');
    const [uploadProgress, setUploadProgress] = useState({});

    const handleFileChange = (e) => {
        setFiles(Array.from(e.target.files));
    };

    const createBatches = (filesToBatch) => {
        const batches = [];
        let currentBatch = [];
        let currentSize = 0;
        const sizeLimit = MAX_REQUEST_SIZE * SAFETY_MARGIN;

        filesToBatch.forEach((file) => {
            if (currentSize + file.size > sizeLimit && currentBatch.length > 0) {
                // Start new batch
                batches.push(currentBatch);
                currentBatch = [file];
                currentSize = file.size;
            } else {
                // Add to current batch
                currentBatch.push(file);
                currentSize += file.size;
            }
        });

        if (currentBatch.length > 0) {
            batches.push(currentBatch);
        }

        return batches;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (files.length === 0) {
            setMessage('Please select at least one file');
            return;
        }

        setUploading(true);
        setMessage('');
        setUploadProgress({});

        let successCount = 0;
        let failureCount = 0;

        try {
            token = token.token;
            console.log('token: ', token);

            // Create batches based on size
            const batches = createBatches(files);
            console.log(`Uploading ${files.length} files in ${batches.length} batch(es)`);

            for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
                const batch = batches[batchIndex];
                
                // Create FormData with all files in this batch
                const formData = new FormData();
                batch.forEach((file) => {
                    formData.append('file', file);
                });

                // Generate metadata array with n objects for n images in this batch
                const metadata = batch.map(() => ({}));
                formData.append('metadata', JSON.stringify(metadata));

                // Update progress for files in this batch
                batch.forEach((file) => {
                    setUploadProgress((prev) => ({
                        ...prev,
                        [file.name]: `batch ${batchIndex + 1}/${batches.length}`,
                    }));
                });

                try {
                    const response = await fetch('/api/photo/photos', {
                        method: 'POST',
                        headers: { Authorization: 'Bearer ' + token },
                        body: formData,
                    });

                    if (response.ok) {
                        batch.forEach((file) => {
                            setUploadProgress((prev) => ({
                                ...prev,
                                [file.name]: 'success',
                            }));
                        });
                        successCount += batch.length;
                    } else {
                        batch.forEach((file) => {
                            setUploadProgress((prev) => ({
                                ...prev,
                                [file.name]: 'failed',
                            }));
                        });
                        failureCount += batch.length;
                    }
                } catch (error) {
                    batch.forEach((file) => {
                        setUploadProgress((prev) => ({
                            ...prev,
                            [file.name]: 'failed',
                        }));
                    });
                    failureCount += batch.length;
                    console.error(`Error uploading batch ${batchIndex + 1}:`, error);
                }
            }

            // Generate summary message
            let summaryMessage = `Upload complete: ${successCount} succeeded`;
            if (failureCount > 0) {
                summaryMessage += `, ${failureCount} failed`;
            }
            setMessage(summaryMessage);
            setFiles([]);
            e.target.reset();
        } catch (error) {
            setMessage('Error during upload');
            console.error(error);
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="upload-card">
            <h2>Upload Images</h2>
            <form onSubmit={handleSubmit}>
                <div className="upload-actions">
                    <label className="photo-browse-label">
                        <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleFileChange}
                            disabled={uploading}
                        />
                        Browse files
                    </label>
                    <button type="submit" className="photo-button" disabled={uploading}>
                        {uploading ? 'Uploading...' : 'Upload'}
                    </button>
                    <button
                        type="button"
                        className="photo-button"
                        onClick={() => navigate('/advanced-upload')}
                        disabled={uploading}
                    >
                        Advanced upload
                    </button>
                </div>
            </form>
            {files.length > 0 && (
                <div className="upload-status">
                    <h3>Selected Files ({files.length})</h3>
                    <ul>
                        {files.map((file, index) => (
                            <li key={index}>
                                {file.name}
                                {uploadProgress[file.name] && (
                                    <span> - {uploadProgress[file.name]}</span>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {message && <p className="upload-status">{message}</p>}
        </div>
    );
}