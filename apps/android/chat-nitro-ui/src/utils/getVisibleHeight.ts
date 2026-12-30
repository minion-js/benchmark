type Place = { y: number; height: number };

export const VISIBLE_SHARE = 0.6;

export const getVisibleHeight = (place: Place, area: Place) => {
    const top = Math.max(place.y, area.y);
    const bottom = Math.min(place.y + place.height, area.y + area.height);

    return Math.max(0, bottom - top);
};
