import React, { useState } from 'react';

const ImageWithTags = ({ imageUrl, tags, mobile = false }) => {
    const [expandedTag, setExpandedTag] = useState(null);
    const visibleTags = (Array.isArray(tags) ? tags : []).filter((tag) => {
        if (tag?.x == null || tag?.y == null) return false;

        const x = Number(tag.x);
        const y = Number(tag.y);

        return Number.isFinite(x)
            && Number.isFinite(y)
            && !(x === 0 && y === 0);
    });

    function keepImageShowing(event) {
        event.stopPropagation();
    }

    if (mobile) {
        return (
            <>
                <div className="relative inline-block max-w-full mobile-image-wrap" onClick={keepImageShowing}>
                    <img src={imageUrl} alt="Tagged Image" className="block w-full h-auto" />
                    {visibleTags.map((tag, index) => (
                        <button
                            type="button"
                            key={`${tag.name}-${index}`}
                            className="tag-icon-button"
                            style={{
                                left: `${tag.x * 100}%`,
                                top: `${tag.y * 100}%`,
                            }}
                            onClick={(event) => {
                                event.stopPropagation();
                                setExpandedTag(tag);
                            }}
                            aria-label={`View tag ${tag.name}`}
                            title={tag.name}
                        >
                            {tag.name?.charAt(0)?.toUpperCase() || '#'}
                        </button>
                    ))}
                </div>
                {expandedTag && (
                    <div className="tag-expanded-backdrop" onClick={() => setExpandedTag(null)}>
                        <div className="tag-expanded-sheet" onClick={(event) => event.stopPropagation()}>
                            <button type="button" className="tag-expanded-close" onClick={() => setExpandedTag(null)} aria-label="Close tag detail">×</button>
                            <h4>{expandedTag.name}</h4>
                        </div>
                    </div>
                )}
            </>
        );
    }

    return (
        <div className="relative inline-block max-w-full">
            <img src={imageUrl} alt="Tagged Image" className="block w-full h-auto" onClick={keepImageShowing}/>
            {visibleTags.map((tag, index) => (
                <div
                    key={index}
                    className="absolute bg-black/70 text-white px-2 py-1 rounded text-sm whitespace-nowrap pointer-events-none transform -translate-x-1/2 -translate-y-1/2 z-10
                     hover:bg-black/90 hover:cursor-default"
                    style={{
                        left: `${tag.x * 100}%`,
                        top: `${tag.y * 100}%`,
                    }}
                >
                    {tag.name}
                </div>
            ))}
        </div>
    );
};

export default ImageWithTags;