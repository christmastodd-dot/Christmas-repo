// All tunable game content lives here. No logic.
const D = {
  START_CASH: 34000,
  HOUR_MS: 800,                       // real time per game hour at 1x
  OPEN: 11, HOURS: 12,                // 11:00 to 23:00
  RUSH: [1.1, 1.4, .8, .4, .4, .7, 1.3, 1.7, 1.6, 1.3, .8, .5],
  DAYS: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  DAY_F: [.85, .85, .95, 1, 1.2, 1.3, 1.05],
  COLS: 7, ROWS: 6,                   // floor plan; row 0 is the kitchen

  HOODS: [
    { id: 'industrial', name: 'Industrial', col: 0, row: 2, color: '#b9a58c', cost: 9000, rent: 450, demand: 210, price: 11, sens: 2.6, amb: .5, likes: ['sausage', 'pepperoni', 'ham', 'cheddar'], hates: ['truffle', 'lobster', 'olive'], dough: ['thick', 'stuffed'], sauce: ['bbq', 'tomato'], who: 'Shift workers. Big, cheap and filling.' },
    { id: 'suburbs', name: 'Suburbs', col: 0, row: 1, color: '#a9cf7c', cost: 12000, rent: 600, demand: 200, price: 13, sens: 1.9, amb: .9, likes: ['ham', 'mozzarella', 'pepper', 'chicken'], hates: ['anchovies', 'gorgonzola', 'chili'], dough: ['thick', 'thin'], sauce: ['tomato', 'bbq'], who: 'Families. Nothing weird on it, please.' },
    { id: 'university', name: 'University', col: 2, row: 0, color: '#e0b98a', cost: 15000, rent: 750, demand: 270, price: 10, sens: 3, amb: .6, likes: ['pepperoni', 'mozzarella', 'chili', 'onion'], hates: ['anchovies', 'lobster'], dough: ['stuffed', 'thick'], sauce: ['spicy', 'bbq'], who: 'Students. Huge appetite, tiny budget.' },
    { id: 'old_quarter', name: 'Old Quarter', col: 2, row: 1, color: '#e3a07c', cost: 17000, rent: 850, demand: 210, price: 14, sens: 1.6, amb: 1, likes: ['chili', 'chicken', 'onion', 'olive'], hates: ['ham', 'cheddar'], dough: ['thin', 'wholegrain'], sauce: ['spicy', 'pesto'], who: 'Cooks’ families. They want heat and flavour.' },
    { id: 'harbor', name: 'Harbor', col: 1, row: 2, color: '#9cc6c9', cost: 20000, rent: 1000, demand: 230, price: 15, sens: 1.4, amb: 1, likes: ['shrimp', 'anchovies', 'olive', 'lobster'], hates: ['ham', 'sausage'], dough: ['thin', 'stuffed'], sauce: ['white', 'tomato'], who: 'Tourists and deckhands. Anything from the sea.' },
    { id: 'downtown', name: 'Downtown', col: 1, row: 0, color: '#b7bccb', cost: 28000, rent: 1500, demand: 300, price: 16, sens: 1.3, amb: 1.1, likes: ['mushroom', 'gorgonzola', 'olive', 'mozzarella'], hates: ['cheddar', 'sausage'], dough: ['thin', 'wholegrain'], sauce: ['pesto', 'white'], who: 'Office lunches. Light, smart, and fast.' },
    { id: 'uptown', name: 'Uptown', col: 0, row: 0, color: '#8fbf9a', cost: 38000, rent: 2100, demand: 190, price: 22, sens: .8, amb: 1.6, likes: ['truffle', 'lobster', 'gorgonzola', 'mushroom'], hates: ['ham', 'cheddar', 'pepperoni'], dough: ['thin', 'wholegrain'], sauce: ['white', 'pesto'], who: 'Old money. They eat the room before the food.' },
  ],

  DOUGH: [
    { id: 'thin', name: 'Thin', cost: .7, color: '#e9b26b' }, { id: 'thick', name: 'Thick', cost: 1, color: '#dd9a4c' },
    { id: 'stuffed', name: 'Stuffed', cost: 1.5, color: '#e8a93f' }, { id: 'wholegrain', name: 'Wholegrain', cost: 1.1, color: '#b47c48' },
  ],
  SAUCE: [
    { id: 'tomato', name: 'Tomato', cost: .3, color: '#cf3a22' }, { id: 'spicy', name: 'Spicy', cost: .4, color: '#b3200f' },
    { id: 'bbq', name: 'Barbecue', cost: .5, color: '#7b3317' }, { id: 'white', name: 'White garlic', cost: .6, color: '#f6e8c6' },
    { id: 'pesto', name: 'Pesto', cost: .8, color: '#6f9436' },
  ],
  // cost is per piece placed
  TOPS: [
    { id: 'mozzarella', name: 'Mozzarella', cost: .11, cheese: 1 }, { id: 'cheddar', name: 'Cheddar', cost: .09, cheese: 1 }, { id: 'gorgonzola', name: 'Gorgonzola', cost: .19, cheese: 1 },
    { id: 'pepperoni', name: 'Pepperoni', cost: .13 }, { id: 'sausage', name: 'Sausage', cost: .15 }, { id: 'ham', name: 'Ham', cost: .12 }, { id: 'chicken', name: 'Chicken', cost: .17 },
    { id: 'anchovies', name: 'Anchovy', cost: .14 }, { id: 'shrimp', name: 'Shrimp', cost: .3 }, { id: 'lobster', name: 'Lobster', cost: .62 },
    { id: 'mushroom', name: 'Mushroom', cost: .07 }, { id: 'pepper', name: 'Pepper', cost: .06 }, { id: 'olive', name: 'Olive', cost: .07 }, { id: 'onion', name: 'Red onion', cost: .04 }, { id: 'chili', name: 'Chili', cost: .05 }, { id: 'basil', name: 'Basil', cost: .05 }, { id: 'truffle', name: 'Truffle', cost: .7 },
  ],
  PAIRS: [['mozzarella', 'basil'], ['pepperoni', 'mozzarella'], ['pepperoni', 'chili'], ['sausage', 'onion'], ['ham', 'mushroom'], ['chicken', 'onion'], ['chicken', 'cheddar'], ['gorgonzola', 'mushroom'], ['truffle', 'mushroom'], ['truffle', 'mozzarella'], ['lobster', 'basil'], ['shrimp', 'chili'], ['anchovies', 'olive'], ['shrimp', 'mozzarella'], ['sausage', 'pepper'], ['ham', 'mozzarella'], ['olive', 'mozzarella'], ['lobster', 'mozzarella']],
  CLASHES: [['anchovies', 'ham'], ['anchovies', 'chicken'], ['lobster', 'pepperoni'], ['lobster', 'cheddar'], ['truffle', 'chili'], ['truffle', 'anchovies'], ['shrimp', 'sausage'], ['shrimp', 'gorgonzola'], ['lobster', 'gorgonzola'], ['cheddar', 'anchovies']],

  HOUSE: [
    { name: 'The Classic', dough: 'thin', sauce: 'tomato', price: 12, tops: { mozzarella: 9, pepperoni: 8, basil: 4 } },
    { name: 'Meat Feast', dough: 'thick', sauce: 'tomato', price: 13, tops: { pepperoni: 7, sausage: 7, ham: 6, mozzarella: 5 } },
    { name: 'BBQ Chicken', dough: 'thick', sauce: 'bbq', price: 13, tops: { chicken: 9, cheddar: 7, onion: 7 } },
    { name: 'The Mediterranean', dough: 'thin', sauce: 'white', price: 16, tops: { anchovies: 6, olive: 7, mozzarella: 7, shrimp: 5 } },
    { name: 'Garden Deluxe', dough: 'wholegrain', sauce: 'pesto', price: 14, tops: { mushroom: 8, pepper: 6, olive: 6, mozzarella: 6 } },
  ],

  ITEMS: [
    { id: 'oven', name: 'Gas oven', zone: 'kitchen', cost: 1500, rate: 7, desc: '7 pizzas an hour' },
    { id: 'deck', name: 'Deck oven', zone: 'kitchen', cost: 3800, rate: 13, q: 3, desc: '13 an hour, better bake' },
    { id: 'wood', name: 'Wood-fired oven', zone: 'kitchen', cost: 9000, rate: 15, q: 10, desc: '15 an hour, superb bake' },
    { id: 'prep', name: 'Prep counter', zone: 'kitchen', cost: 900, desc: 'Cooks 15% faster (max 2)' },
    { id: 'fridge', name: 'Cold store', zone: 'kitchen', cost: 1600, desc: 'Ingredients 10% cheaper (max 1)' },
    { id: 'table', name: 'Café table', zone: 'floor', cost: 200, seats: 2, comfort: 1, desc: '2 seats, basic' },
    { id: 'family', name: 'Family table', zone: 'floor', cost: 450, seats: 4, comfort: 3, desc: '4 seats, decent' },
    { id: 'booth', name: 'Booth', zone: 'floor', cost: 1100, seats: 4, comfort: 8, desc: '4 seats, cosy' },
    { id: 'linen', name: 'Linen table', zone: 'floor', cost: 1800, seats: 4, comfort: 14, desc: '4 seats, elegant' },
    { id: 'plant', name: 'Lemon tree', zone: 'floor', cost: 150, amb: 3, desc: 'Cheers up tables beside it' },
    { id: 'art', name: 'Statue', zone: 'floor', cost: 700, amb: 6, desc: 'Impresses tables beside it' },
    { id: 'juke', name: 'Jukebox', zone: 'floor', cost: 1400, amb: 9, desc: 'Livens up tables beside it' },
    { id: 'fountain', name: 'Fountain', zone: 'floor', cost: 3600, amb: 15, desc: 'Wows tables beside it' },
  ],

  ROLES: {
    cook: { name: 'Cook', wage: 260, per: 65, desc: 'Makes pizzas. Skill lifts quality.' },
    waiter: { name: 'Waiter', wage: 190, per: 45, desc: 'Serves customers.' },
    cleaner: { name: 'Cleaner', wage: 150, per: 30, desc: 'Keeps inspectors happy.' },
    manager: { name: 'Manager', wage: 420, per: 90, desc: 'Speeds up the whole crew. One per shop.' },
    guard: { name: 'Bouncer', wage: 260, per: 60, desc: 'Stops sabotage at the door.' },
  },
  NAMES: ['Gina', 'Marco', 'Rosa', 'Vito', 'Carla', 'Enzo', 'Bianca', 'Luca', 'Nina', 'Paulie', 'Sofia', 'Dino', 'Tessa', 'Rocco', 'Mina', 'Aldo', 'Greta', 'Sal', 'Ivy', 'Nico', 'Dora', 'Remo', 'Pia', 'Gus'],
  SURNAMES: ['Conti', 'Russo', 'Bellini', 'Ferraro', 'Okafor', 'Novak', 'Marino', 'Costa', 'Park', 'Lombardi', 'Silva', 'Greco', 'Moretti', 'Haddad', 'Romano', 'Vega'],

  ADS: [
    { id: 'flyers', name: 'Flyers', cost: 350, boost: .15, desc: '15% more pull for a week' },
    { id: 'radio', name: 'Local radio', cost: 1100, boost: .35, desc: '35% more pull for a week' },
    { id: 'blimp', name: 'Pizza blimp', cost: 3200, boost: .7, desc: '70% more pull for a week' },
  ],

  RIVALS: {
    mike: { name: 'Mafia Mike’s', boss: 'Mafia Mike', color: '#5b3a8c', start: ['industrial', 'old_quarter'], q: 50, price: .95, mean: .9, line: 'Nice place. Be a shame if something happened to it.' },
    bella: { name: 'Bella Roma', boss: 'Signora Bella', color: '#1f7a4d', start: ['uptown', 'downtown'], q: 64, price: 1.1, mean: .2, line: 'Your pizza could not fool a tourist.' },
    king: { name: 'Pizza King', boss: 'The King', color: '#e08a00', start: ['suburbs', 'university'], q: 44, price: .8, mean: .5, line: 'Our lawyers look forward to hearing from you.' },
  },

  CONTACTS: {
    joe: { name: 'Inspector Joe', job: 'Health department', fee: 450, heat: .4, need: 0, desc: 'Your kitchens pass every inspection, unseen.' },
    connie: { name: 'Connie “Clean”', job: 'Accountant', fee: 300, heat: .2, need: 5, desc: 'Turns up to $700 of dirty money a day into clean, minus her 20%.' },
    reed: { name: 'Councilman Reed', job: 'City hall', fee: 900, heat: .3, need: 15, desc: 'Rivals cannot get permits for new shops. Heat fades faster.' },
    don: { name: 'Don Caruso', job: 'The Family', fee: 2500, heat: 0, need: 35, desc: 'Nobody touches your shops, and raids are far rarer.' },
  },
  JOBS: [
    { id: 'stink', name: 'Stink bomb', cost: 300, odds: .85, heat: 8, respect: 2, need: 0, desc: 'Closes the shop for 2 days.' },
    { id: 'rats', name: 'Release the rats', cost: 800, odds: .75, heat: 12, respect: 3, need: 0, desc: 'Wrecks its reputation for weeks.' },
    { id: 'poach', name: 'Poach the chef', cost: 1500, odds: .7, heat: 4, respect: 2, need: 4, desc: 'Its quality falls for good.' },
    { id: 'smash', name: 'Smash the ovens', cost: 2600, odds: .65, heat: 20, respect: 5, need: 10, desc: 'Closes it for 6 days and hurts quality.' },
    { id: 'burn', name: 'Insurance fire', cost: 7500, odds: .55, heat: 38, respect: 10, need: 22, desc: 'The shop is gone.' },
  ],
  RACKET: { cost: 3000, take: 260, heat: 1.5 },
  WIN_HOODS: 6,
};
