'use strict';
// Stable scene IDs used by captured rooms, scene URLs and comparison.
const categories=['Food & drink','Services','Shops','Home','Studios','Workplaces','Culture','Recreation'];
const SPACES=`Night Owl Café|0|84|cafe coffee espresso bar
Tuscan Trattoria|0|78|italian restaurant pizza oven
Dry Cleaners|1|86|garment laundry service
Parisian Bakery|0|85|boulangerie bread pastries
Midnight Ramen|0|80|noodle restaurant Japanese
Corner Florist|2|81|flowers garden
Oak & Ink Books|2|83|bookstore library
Spin City Laundry|1|78|laundromat washer
The Barber Shop|1|82|hair salon
Vinyl Records|2|81|record store music
Silk Boutique|2|75|fashion clothes
Watch Repair|1|79|clocks
Sunday Living Room|3|76|apartment loft television
Blue Kitchen|3|73|cooking
Attic Bedroom|3|74|sleep
The Rec Room|3|81|basement pool
Clay Studio|4|74|pottery
Painter’s Loft|4|74|art painting
Drafting Room|5|75|architect office
Skyline Boardroom|5|79|meeting office
Clinic Waiting Room|1|79|doctor reception
City Newsroom|5|72|newspaper office
Sound Studio|4|73|recording mixing
Retro Arcade|7|72|games
The Sushi Bar|0|82|Japanese restaurant
Copper Brewery|0|76|taproom craft beer
Gelato House|0|74|ice cream parlor
Corner Grocery|2|81|market produce
Route 66 Diner|0|73|restaurant retro jukebox
O’Connell’s Pub|0|82|irish bar
Hardware Store|2|80|tools
Sneaker Gallery|2|79|shoes
Hat Boutique|2|79|hats
Camera Exchange|2|79|photography
Cycle Workshop|1|81|bicycle repair
Toy Emporium|2|77|kids toys
Movie Palace|6|75|cinema theater
Coral Aquarium|6|70|fish ocean
Grand Hotel|1|80|reception lobby
Modern Gallery|6|70|art museum
Boxing Club|7|70|gym
Ballet Studio|4|70|dance
Fireside Cabin|3|78|fireplace lounge
Coastal Lounge|3|79|beach house
Velvet Jazz Club|6|78|live stage music concert
The Conservatory|7|77|greenhouse plants
Private Library|3|75|television study
Joinery Workshop|4|76|carpentry wood shop
First City Bank|1|76|lobby teller
Daily Newsstand|2|85|magazine newspapers`.split('\n').map((row,id)=>{
 const [name,c,floor,tags]=row.split('|');
 return {id,name,group:categories[c],floor:+floor/100,tags}
});
