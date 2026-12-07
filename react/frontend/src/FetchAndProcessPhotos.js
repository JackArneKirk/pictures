import { useEffect, useState } from 'react';

/**
 * Custom hook that turns a list of photo paths into browser-safe object URLs.
 *
 * The backend returns each photo as a file blob, and this hook converts each
 * blob into a temporary URL that can be used directly in an <img> tag. The
 * resolved entries are stored as [path, url] tuples so the UI can render them
 * easily.
 */
export default function useAndProcessPhotos(token, paths) {
  // Keep the fetched photo URLs in state so the component re-renders once the
  // network work completes.
  const [photosList, setPhotosList] = useState([]);

  useEffect(() => {
    if (!token || !paths?.length) {
      setPhotosList([]);
      return;
    }

    async function fetchPhotos() {
      const entries = await Promise.all(
        paths.map(async (entry) => {
          // entry can be either a string path or an array like [id, filePath]
          const fileId = Array.isArray(entry) ? entry[1] : entry;
          if (!fileId) return null;
          try {
            const res = await fetch(`/api/photo/photos/file/${fileId}`, {
              headers: { Authorization: `Bearer ${token}` }
            });

            if (!res.ok) {
              console.error('Failed to fetch photo', fileId, res.status);
              return null;
            }

            const blob = await res.blob();
            return [fileId, URL.createObjectURL(blob)];
          } catch (error) {
            console.error('Unable to load photo:', fileId, error);
            return null;
          }
        })
      );

      setPhotosList(entries.filter(Boolean));
    }

    fetchPhotos();
  }, [token, paths]);

  return { photosList };
}