import React from 'react';

const ImageWithTags = ({ imageUrl, tags }) => {

    console.log("displaying tags: ", tags);
    function keepImageShowing(event) {
        event.stopPropagation();
    }

    return (
        <div className="relative inline-block max-w-full">
            <img src={imageUrl} alt="Tagged Image" className="block w-full h-auto" onClick={keepImageShowing}/>
            {tags.map((tag, index) => (
                <div
                    key={index}
                    className="absolute bg-black/70 text-white px-2 py-1 rounded text-sm whitespace-nowrap pointer-events-none transform -translate-x-1/2 -translate-y-1/2 z-10
                     hover:bg-black/90 hover:cursor-default"
                    style={{
                        left: `${tag.x * 100}%`, // Dynamic left position
                        top: `${tag.y * 100}%`,  // Dynamic top position
                    }}
                >
                    {tag.name}
                </div>
            ))}
        </div>
    );
};

export default ImageWithTags;