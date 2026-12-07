import { useParams } from 'react-router-dom';
import PhotoPage from './PhotoPage';

function CollectionDetailPage() {
  const { collectionId } = useParams();

  return <PhotoPage collectionId={collectionId} />;
}

export default CollectionDetailPage;
