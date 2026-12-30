type Size = { width: number; height: number };

export const fit = (content: Size, box: Size): Size => {
    const scale = Math.min(box.width / content.width, box.height / content.height);

    return { width: content.width * scale, height: content.height * scale };
};
