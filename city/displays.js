'use strict';
// Room coordinates of the front of each panel, in metres. The offline
// furniture builder and runtime pixel shader use the same calibration.
const displays={
 // type, center x, center y, center z, screen width, yaw
 11:[2,1.85,1.055,.53,.52,-.20],
 12:[1,0,1.82,-2.55,2.46,0],
 14:[1,-3.80,1.88,.22,1.62,Math.PI/2],
 15:[1,0,1.95,-2.55,2.94,0],
 18:[2,.1,1.055,.44,.56,-.28],
 19:[1,0,2.08,-2.55,3.08,0],
 20:[1,-3.80,2.38,-.23,1.62,Math.PI/2],
 21:[2,1.62,1.055,1.06,.54,-.30],
 22:[2,0,1.055,-.50,.58,0],
 29:[1,-3.80,2.40,-.10,1.90,Math.PI/2],
 38:[2,1.41,1.055,-.46,.52,-.20],
 43:[1,0,1.76,-2.55,2.1,0],
 46:[2,1.46,1.055,1.01,.54,-.26],
 48:[2,-.64,1.055,-.49,.54,.21]
};
