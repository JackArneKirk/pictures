import PhotoMap from "./PhotoMap";
import Search from "./Search";
import './Map.css';

function MapPage() {
  return (
    <div className="mapContainer">
        <Search />
        <PhotoMap />
    </div>
  );
}

export default MapPage;