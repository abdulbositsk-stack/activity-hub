# Activity player

A tiny site that runs uploaded HTML/ZIP activities on a separate web address, so an
uploaded game cannot read the teacher's Activity Hub login.

Deploy this folder as its own site (for example on Netlify: drag the `play-host` folder
onto app.netlify.com/drop), then put its address in `js/config.js` as `PLAY_ORIGIN`.
If you use another Hub address, add it to `ALLOWED` in `index.html`.
