# MCPODIA Productions and Events

This is a local static preview. No build step, software installation, external scripts or CDN are required. Open the project folder in a terminal and use an existing static HTTP server. For example, with Python available, run `python -m http.server 4181 --bind 127.0.0.1` and visit [the preview](http://127.0.0.1:4181/). If the preview server is already running, just open the link.

## Before a public release

- Add the three confirmed addresses to `links` in `site.js`. The video, MCP Odia on YouTube and Manoj Creative Productions on Instagram currently have no outgoing links.
- The M and play symbol is an original proposal. The monitor artwork, photography, silent 18-second concept reel and draft service descriptions are illustrative. Replace with approved branding, client shots and a final showreel when available.
- The company details are reproduced from the provided client notes. The company information is expandable in Studio.

## Implementation

The WebGL 2 set is constructed in `graphics/set.js`. The camera, lighting palettes, texture uploads, render passes and reel shots live in `graphics/stage.js`. The GLSL material, CRT, reflection, haze and bloom code is in `graphics/shaders.js`. The fallback on browsers without WebGL 2 uses stills. Reduced motion starts with a still camera, skips the text reveal and uses cuts in the opt-in reel.

The supplementary effects in `graphics/motion.js` and `graphics/motion.css` use the Web Animations API, CSS and a canvas oscilloscope. The motion button pauses the set and these effects together. Section links use native in-page navigation. The three `media/stage-*.webp` files are renders of the WebGL set used during startup and as a fallback.

## Local assets

Anton and Manrope are served from the fonts directory. Both include their SIL Open Font License files. The following stock photographs are from [Unsplash](https://unsplash.com/license) and do not depict commissions by MCPODIA.

- [5.webp](https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f)
- [12.webp](https://images.unsplash.com/photo-1503095396549-807759245b35)
- [44.webp](https://images.unsplash.com/photo-1499364615650-ec38552f4f34)
- [29.webp](https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212)
- [3.webp](https://images.unsplash.com/photo-1524368535928-5b5e00ddc76b)
- [18.webp](https://images.unsplash.com/photo-1505236858219-8359eb29e329)
- [30.webp](https://images.unsplash.com/photo-1501612780327-45045538702b)
- [24.webp](https://images.unsplash.com/photo-1528605248644-14dd04022da1)
- [34.webp](https://images.unsplash.com/photo-1484755560615-a4c64e778a6c)
- [28.webp](https://images.unsplash.com/photo-1478737270239-2f02b77fc618)
- [14.webp](https://images.unsplash.com/photo-1485846234645-a62644f84728)
