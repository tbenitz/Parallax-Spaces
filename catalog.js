'use strict';
// Each space declares compatible performances and effects. The clear aisle starts
// below all fixed furniture. Coordinates are fractions of the photograph.
const INDOOR = {
  walk:'Walk past', browse:'Stop & browse', text:'Check phone', call:'Phone call',
  sip:'Coffee break', shop:'Shopping bags', tray:'Table service', read:'Read a book',
  carry:'Box delivery', sweep:'Sweep the floor', fan:'Ceiling fan', tv:'TV broadcast',
  steam:'Rising steam', fire:'Firelight', neon:'Neon flicker', spin:'Spin cycle',
  stripe:'Barber pole', dust:'Floating dust', fish:'Reef fish', bulbs:'Chasing bulbs'
};
const OUTDOOR = {
  stroll:'Promenade', run:'Jogging', dog:'Dog walk', cycle:'Cyclist', skate:'Skateboard',
  photo:'Take a photo', drink:'Takeaway coffee', market:'Market shopper', hike:'Trekking poles',
  hoop:'Dribble', guitar:'Guitar solo', crowd:'Concert crowd', cab:'Taxi', drive:'Passing car',
  kite:'Flying kite', birds:'Birds in flight', leaves:'Autumn leaves', snow:'Snowfall',
  petals:'Blossom drift', flies:'Fireflies', beams:'Stage lighting', sparks:'Campfire embers',
  smoke:'Grill smoke', water:'Water shimmer', beacon:'Lighthouse beam', fountain:'Fountain spray',
  rain:'Rain showers', festoon:'String lights', tumble:'Tumbleweed', plane:'Passing plane'
};
const categories=['Food & drink','Services','Shops','Home','Studios','Workplaces','Culture','Recreation','Parks','Street food','Live music','Markets','Waterfront','City streets','Wilderness','Roadside'];
// name | group | clearance | actions | effects | foreground | additional search terms
const SPACES = `Night Owl Café|0|84|sip tray browse shop|steam neon|0|cafe coffee espresso bar
Tuscan Trattoria|0|78|tray sip call|fire dust|1|italian restaurant pizza oven
Dry Cleaners|1|86|shop carry text|dust|2|garment laundry service
Parisian Bakery|0|85|shop tray sip|dust|1|boulangerie bread pastries
Midnight Ramen|0|80|tray browse sip|steam|4|noodle restaurant Japanese
Corner Florist|2|81|browse shop carry|dust|3|flowers garden
Oak & Ink Books|2|83|read browse shop|dust|5|bookstore library
Spin City Laundry|1|78|text carry call|spin neon|2|laundromat washer
The Barber Shop|1|82|call text sweep|stripe|4|hair salon
Vinyl Records|2|81|browse shop text|neon|0|record store music
Silk Boutique|2|75|shop browse call|dust|1|fashion clothes
Watch Repair|1|79|browse read carry|dust|5|clocks
Sunday Living Room|3|76|sip read call|tv|0|apartment loft television
Blue Kitchen|3|73|carry tray sip|steam|3|cooking
Attic Bedroom|3|74|read text sip|dust|1|sleep
The Rec Room|3|81|sip call text|tv neon|4|basement pool
Clay Studio|4|74|carry browse sip|dust|3|pottery
Painter’s Loft|4|74|browse read carry|dust|5|art painting
Drafting Room|5|75|read call carry|fan dust|2|architect office
Skyline Boardroom|5|79|call text sip|dust|2|meeting office
Clinic Waiting Room|1|79|text read call|dust|0|doctor reception
City Newsroom|5|72|read call carry|fan|4|newspaper office
Sound Studio|4|73|text call sip|dust|2|recording mixing
Retro Arcade|7|72|browse text sip|bulbs|4|games
The Sushi Bar|0|82|tray browse sip|dust|4|Japanese restaurant
Copper Brewery|0|76|tray sip carry|fan|0|taproom craft beer
Gelato House|0|74|shop browse tray|dust|1|ice cream parlor
Corner Grocery|2|81|shop carry browse|fan|2|market produce
Route 66 Diner|0|73|tray sip call|neon|4|restaurant retro jukebox
O’Connell’s Pub|0|82|sip tray call|fan|1|irish bar
Hardware Store|2|80|carry browse shop|dust|4|tools
Sneaker Gallery|2|79|shop browse text|dust|2|shoes
Hat Boutique|2|79|browse shop read|dust|1|hats
Camera Exchange|2|79|browse shop carry|dust|0|photography
Cycle Workshop|1|81|carry text browse|dust|4|bicycle repair
Toy Emporium|2|77|shop browse carry|dust|5|kids toys
Movie Palace|6|75|text call browse|bulbs|1|cinema theater
Coral Aquarium|6|70|browse text read|fish|2|fish ocean
Grand Hotel|1|80|call shop text|dust|5|reception lobby
Modern Gallery|6|70|browse read text|dust|2|art museum
Boxing Club|7|70|text sip call|fan|4|gym
Ballet Studio|4|70|call text sip|dust|3|dance
Fireside Cabin|3|78|read sip carry|fire|5|fireplace lounge
Coastal Lounge|3|79|sip read call|fan|3|beach house
Velvet Jazz Club|6|78|tray sip text|bulbs|1|live stage music concert
The Conservatory|7|77|browse read sip|dust|3|greenhouse plants
Private Library|3|75|read sip call|tv|5|television study
Joinery Workshop|4|76|carry read sweep|dust fan|4|carpentry wood shop
First City Bank|1|76|text call browse|dust|2|lobby teller
Daily Newsstand|2|85|read shop browse|dust|4|magazine newspapers
Autumn Park|8|83|dog run cycle photo skate|leaves water|8|city park bench
Taco Cart|9|79|market drink photo|smoke festoon|6|night market street vendor
Open Air Concert|10|86|guitar crowd photo|beams|9|outdoor live music show festival
Farmers’ Market|11|84|market drink photo|birds|7|street vendor fruit
Pacific Boardwalk|12|77|skate cycle run dog photo|kite birds water|6|beach pier ocean
Blossom Garden|8|85|photo drink|petals water|7|park cherry Japanese
Brooklyn Bodega|13|86|market dog drink|rain|6|storefront city
Marina Walk|12|80|cycle photo run skate|water birds|8|boats harbor
Neighborhood Court|7|77|hoop run skate|leaves|8|park basketball
Denver at Dusk|13|76|cab drive cycle|rain|6|city traffic street
Winter Village|11|79|market drink photo|snow festoon|6|holiday christmas
Fountain Square|13|75|photo dog drink|fountain birds|7|plaza
Maple Street|13|86|drive cycle skate|leaves|8|suburb house street
Red Rock Highway|15|82|drive cycle|tumble plane|9|desert road
Pine Camp|14|89|drink photo|sparks flies|7|campfire campsite woods
Left Bank Terrace|0|89|drink market photo|rain|6|restaurant outdoor cafe
River Promenade|12|82|run cycle skate dog|water plane|6|bridge skyline
Alpine Lookout|14|78|hike photo|birds|7|mountains lake trail
Desert Gas Stop|15|79|drive cycle|tumble plane|9|station pumps
Lighthouse Point|12|86|run cycle dog photo|beacon birds|7|ocean coast`.split('\n').map((row,id)=>{
  const [name,c,floor,acts,fx,front,tags]=row.split('|'), outside=id>=50;
  const actions=acts.split(' '), effects=fx.split(' ');
  const base=outside?'stroll':'walk';
  if(![59,63,64,67,68].includes(id))actions.push(base);
  if(!outside&&!actions.includes('sweep'))actions.push('sweep');
  return {id,name,group:categories[c],outside,floor:+floor/100,actions,effects,front:+front,tags};
});
