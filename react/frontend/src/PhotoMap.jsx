import { Form, FormGroup, Input } from 'reactstrap';
import { Map, MapClusterLayer, MapControls, MapPopup, MapMarker, MarkerContent, MarkerTooltip, MarkerPopup } from "./components/ui/map";
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom'
import { Marker } from 'maplibre-gl';

function PhotoMap() {


    const [selectedPoint, setSelectedPoint] = useState(null);
    const [selectedImageURL, setSelectedImageURL] = useState(null);
    const [data, setData] = useState(null);
    const [points, setPoints] = useState([]);
    const navigate = useNavigate();


    async function fetchData() {
        const response = await fetch("/api/photo/geos", {
            method: 'GET',
            headers: { Authorization: 'Bearer ' + token }
        });
        if (response.ok) {
            const responseJSON = await response.json();
            console.log("json: ", responseJSON.features);
            if (responseJSON.features != null) {
                console.log("json: ", responseJSON.features[0].geometry.coordinates[0]);

            }
            setData(responseJSON);
            setPoints(responseJSON.features);
        }
    };

    const token = sessionStorage.getItem("photo-app-token");
    useEffect(() => {
        if (token != null) {
            fetchData();
        } else {
            console.log("not logged in (no token in session storage)...");
            navigate("/login");
        }

    }, [token]);

    useEffect(() => {
        async function getImageURL() {
            if (selectedPoint != null) {
                const path = selectedPoint.properties.path;
                console.log("path: ", selectedPoint);
                const resp = await fetch("/api/photo/photos/file/" + path, {
                    method: "GET",
                    headers: { Authorization: 'Bearer ' + token }
                });
                const blob = await resp.blob();
                const url = URL.createObjectURL(blob);
                setSelectedImageURL(url);
            }
        }

        getImageURL();
    }, [selectedPoint]);

    return (
        <div className="h-[700px] w-full">
            <Map center={[0.176, 55]} zoom={6}>
                <MapControls
                    position="bottom-right"
                    showZoom
                    showLocate
                    showFullscreen
                />
                <MapClusterLayer
                    data={data}
                    clusterRadius={50}
                    clusterMaxZoom={14}
                    clusterColors={["#22c55e", "#eab308", "#ef4444"]}
                    pointColor="#3b82f6"
                    onPointClick={(feature, coordinates) => {
                        setSelectedPoint({
                            coordinates,
                            properties: feature.properties,
                        });
                    }}
                >
                    {(item) => {
                        //if(item.cluster){
                        <MapMarker
                            key={item.type}
                            longitude={item.geometry.coordinates[0]}
                            latitude={item.geometry.coordinates[1]}
                        >
                            <MarkerContent>
                                <div className="size-4 rounded-full bg-primary border-2 border-white shadow-lg" />
                            </MarkerContent>
                            <MarkerTooltip>{item.name}</MarkerTooltip>
                            <MarkerPopup>
                                <div className="space-y-1">
                                    <p className="font-medium text-foreground">{item.name}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {item.geometry.coordinates[1]}, {item.geometry.coordinates[0]}
                                    </p>
                                </div>
                            </MarkerPopup>
                        </MapMarker>
                    }}
                </MapClusterLayer>

                {selectedPoint && (
                    <MapPopup
                        key={`${selectedPoint.coordinates[0]}-${selectedPoint.coordinates[1]}`}
                        longitude={selectedPoint.coordinates[0]}
                        latitude={selectedPoint.coordinates[1]}
                        onClose={() => setSelectedPoint(null)}
                        closeOnClick={false}
                        focusAfterOpen={false}
                        closeButton
                    >
                        <div className="space-y-1 p-1">
                            <img className="img-sm w-20 h-20" src={selectedImageURL} />
                            <p className="text-sm">
                                Tags:{" "}
                            </p>
                        </div>
                    </MapPopup>
                )}
            </Map>
        </div >
    );

    //     {points.map((location) => (
    //     <MapMarker
    //         key={location.type}
    //         longitude={location.properties.coordinates[1]}
    //         latitude={location.properties.coordinates[0]}
    //     >
    //         <MarkerContent>
    //             <div className="size-4 rounded-full bg-primary border-2 border-white shadow-lg" />
    //         </MarkerContent>
    //         <MarkerTooltip>{location.name}</MarkerTooltip>
    //         <MarkerPopup>
    //             <div className="space-y-1">
    //                 <p className="font-medium text-foreground">{location.name}</p>
    //                 <p className="text-xs text-muted-foreground">
    //                     {location.properties.coordinates[0]}, {location.properties.coordinates[1]}
    //                 </p>
    //             </div>
    //         </MarkerPopup>
    //     </MapMarker>
    // ))}


    // return (
    //     <div className="h-[900px] p-0 overflow-hidden">
    //         <Map center={[0.006, 53.8128]} zoom={6.5}>
    //             <MapClusterLayer
    //                 data={data}
    //                 clusterRadius={50}
    //                 clusterMaxZoom={14}
    //                 clusterColors={["#22c55e", "#eab308", "#ef4444"]}
    //                 pointColor="#3b82f6"
    //                 onPointClick={(feature, coordinates) => {
    //                     setSelectedPoint({
    //                         coordinates,
    //                         properties: feature.properties,
    //                     });
    //                 }}>
    //                 {(item) => {
    //                     console.log("item: ", item);
    //                     if (item.cluster) {
    //                         return (
    //                             <Marker key={item.id}
    //                                 longitude={item.properties.coordinates[0]}
    //                                 latitude={item.properties.coordinates[0]} />
    //                         );
    //                     }else{
    //                         return <Marker key={item.id} />
    //                     }
    //                 }
    //                 }
    //             </MapClusterLayer>
    //             {selectedPoint && (
    //                 <MapPopup
    //                     key={`${selectedPoint.coordinates[0]}-${selectedPoint.coordinates[1]}`}
    //                     longitude={selectedPoint.coordinates[0]}
    //                     latitude={selectedPoint.coordinates[1]}
    //                     onClose={() => setSelectedPoint(null)}
    //                     closeOnClick={false}
    //                     focusAfterOpen={false}
    //                     closeButton
    //                 >
    //                     <div className="space-y-1 p-1">
    //                         <p className="text-sm">
    //                             Magnitude: {selectedPoint.properties.mag}
    //                         </p>
    //                         <p className="text-sm">
    //                             Tsunami:{" "}
    //                             {selectedPoint.properties?.tsunami === 1 ? "Yes" : "No"}
    //                         </p>
    //                     </div>
    //                 </MapPopup>
    //             )}
    //             <MapControls />
    //         </Map>
    //     </div>
    // );
}

export default PhotoMap;