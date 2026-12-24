// Finds icons by everyday words, in English and common Hindi or Gujarati words typed in English.

export const iconGroups: { name: string; icons: string[] }[] = ([
  ['Food and drink', 'fork.knife cup.and.saucer takeoutbag.and.cup.and.straw wineglass mug birthday.cake carrot fish frying.pan popcorn waterbottle refrigerator'],
  ['Shopping', 'basket bag star tshirt shoe barcode gift tag storefront sunglasses crown shippingbox'],
  ['Travel', 'tram car bicycle scooter airplane fuelpump ev.charger parkingsign suitcase map ferry bed.double'],
  ['Home', 'house sofa lamp.table washer fan key hammer wrench.and.screwdriver paintbrush spigot shower leaf'],
  ['Bills and money', 'doc.text bolt drop flame wifi phone tv creditcard banknote indianrupeesign building.columns percent'],
  ['Health and care', 'cross.case heart pills stethoscope syringe dumbbell figure.run figure.yoga brain.head.profile eyeglasses scissors comb'],
  ['Family', 'figure.2.and.child.holdinghands stroller teddybear figure.child pawprint dog cat camera.macro balloon hands.sparkles sparkles person.2'],
  ['Fun', 'ticket gamecontroller music.note headphones film camera theatermasks paintpalette soccerball cricket.ball beach.umbrella tent'],
  ['Work and study', 'book graduationcap briefcase laptopcomputer printer pencil backpack building.2 newspaper calendar envelope square.grid.2x2'],
] as const).map(([name, icons]) => ({ name, icons: icons.split(' ') }))

/** What people call the things each icon stands for. */
const meaning: Record<string, string> = {
  'fork.knife': 'food eat eating eating out restaurant dinner lunch breakfast meal hotel khana dining swiggy zomato dhaba thali',
  'cup.and.saucer': 'tea coffee chai cafe snack nasta nashta',
  'takeoutbag.and.cup.and.straw': 'takeaway takeout parcel burger fast food junk food delivery swiggy zomato snack cold drink juice pizza eating',
  'wineglass': 'wine alcohol drink bar party daru liquor pub',
  'mug': 'beer coffee drink milk doodh bar',
  'birthday.cake': 'cake birthday sweet mithai dessert bakery party celebration ice cream',
  'carrot': 'vegetable sabzi sabji shaak grocery fruit market mandi',
  'fish': 'fish meat chicken seafood nonveg mutton egg',
  'frying.pan': 'cooking cook kitchen rasoi egg maid utensil',
  'popcorn': 'popcorn snack movie',
  'waterbottle': 'water bottle bisleri pani drinking water can',
  'refrigerator': 'fridge refrigerator appliance milk dairy kitchen electronics',
  'basket': 'online shopping grocery kirana ration supermarket dmart blinkit zepto instamart cart market amazon flipkart',
  'bag': 'shopping bag handbag purse mall online shopping amazon flipkart myntra',
  'star': 'star favourite special wish important',
  'tshirt': 'clothes cloth clothing fashion shirt kapda dress garment myntra',
  'shoe': 'shoes footwear sneaker chappal sandal',
  'barcode': 'barcode scan mall store retail',
  'gift': 'gift present birthday wedding shagun rakhi diwali festival donation',
  'tag': 'sale offer discount price tag label',
  'storefront': 'shop store dukan kirana market grocery',
  'sunglasses': 'sunglasses goggles fashion accessory',
  'crown': 'jewellery jewelry gold ornament luxury premium membership',
  'shippingbox': 'parcel courier delivery package amazon flipkart online shopping order',
  'tram': 'bus metro train public transport commute ticket travel',
  'car': 'car cab taxi uber ola rapido drive vehicle gaadi',
  'bicycle': 'cycle bicycle bike cycling',
  'scooter': 'scooter scooty activa bike two wheeler motorcycle vehicle',
  'airplane': 'flight plane airplane trip holiday vacation airport travel',
  'fuelpump': 'petrol fuel diesel cng gas pump',
  'ev.charger': 'ev electric charging charger vehicle',
  'parkingsign': 'parking toll fastag',
  'suitcase': 'luggage trip holiday vacation tour bag travel',
  'map': 'map trip tour travel place',
  'ferry': 'ship boat ferry cruise',
  'bed.double': 'hotel stay room bed sleep pg hostel oyo mattress',
  'house': 'rent home household ghar society maintenance flat',
  'sofa': 'sofa furniture couch interior',
  'lamp.table': 'lamp light decor furniture',
  'washer': 'washing machine laundry appliance clothes iron dhobi',
  'fan': 'fan ac cooler appliance electronics',
  'key': 'lock deposit house rent broker',
  'hammer': 'repair tool carpenter renovation hardware',
  'wrench.and.screwdriver': 'repair service maintenance mechanic plumber garage car service',
  'paintbrush': 'paint painting renovation',
  'spigot': 'tap plumber water bill plumbing',
  'shower': 'bath bathroom shower toiletry soap',
  'leaf': 'plant garden nature gardening mali',
  'doc.text': 'utility bill receipt invoice tax document',
  'bolt': 'electricity light bill bijli power current utility',
  'drop': 'water bill pani utility',
  'flame': 'gas cylinder lpg png utility cooking gas',
  'wifi': 'internet wifi broadband jio airtel fiber recharge utility',
  'phone': 'phone mobile recharge telephone jio airtel vi prepaid postpaid call utility',
  'tv': 'tv television dth cable netflix hotstar prime ott subscription',
  'creditcard': 'credit card debit card bank banking online banking payment emi atm',
  'banknote': 'cash money salary note paisa loan lend udhar banking',
  'indianrupeesign': 'rupee money paisa upi online payment transfer investment sip mutual fund banking',
  'building.columns': 'bank banking online banking netbanking loan emi government tax fd',
  'percent': 'interest tax gst emi loan percent discount',
  'cross.case': 'doctor hospital medical health clinic medicine first aid',
  'heart': 'health love heart charity donation insurance',
  'pills': 'medicine tablet dawa pharmacy medical chemist',
  'stethoscope': 'doctor checkup hospital clinic',
  'syringe': 'injection vaccine blood test lab',
  'dumbbell': 'gym fitness workout exercise',
  'figure.run': 'running sport fitness marathon exercise',
  'figure.yoga': 'yoga fitness meditation exercise',
  'brain.head.profile': 'mental therapy mind learning',
  'eyeglasses': 'glasses spectacles chashma eye lens optician',
  'scissors': 'haircut salon parlour barber tailor beauty',
  'comb': 'hair salon parlour beauty grooming',
  'figure.2.and.child.holdinghands': 'family kids children parents home',
  'stroller': 'baby stroller diaper newborn',
  'teddybear': 'toy baby kids khilona',
  'figure.child': 'child kid son daughter school',
  'pawprint': 'pet animal vet',
  'dog': 'dog pet',
  'cat': 'cat pet',
  'camera.macro': 'flower puja phool pooja temple bouquet',
  'balloon': 'party birthday celebration event',
  'hands.sparkles': 'cleaning maid sanitizer wash puja temple',
  'sparkles': 'beauty cosmetics makeup cleaning special',
  'person.2': 'friends people couple wife husband group',
  'ticket': 'movie ticket popcorn cinema show event bookmyshow entertainment fun',
  'gamecontroller': 'game gaming playstation xbox pubg',
  'music.note': 'music song spotify concert',
  'headphones': 'headphone earphone music electronics airpods',
  'film': 'movie film cinema video netflix entertainment',
  'camera': 'camera photo photography studio',
  'theatermasks': 'drama theatre natak show entertainment',
  'paintpalette': 'art hobby craft drawing',
  'soccerball': 'football sport turf',
  'cricket.ball': 'cricket sport turf ipl',
  'beach.umbrella': 'beach holiday vacation goa trip',
  'tent': 'camping trek picnic trip',
  'book': 'book study reading course stationery',
  'graduationcap': 'education school college fees tuition class course',
  'briefcase': 'office work business job',
  'laptopcomputer': 'laptop computer electronics gadget software online subscription',
  'printer': 'print xerox printer stationery',
  'pencil': 'stationery pen school writing',
  'backpack': 'school bag backpack kids college',
  'building.2': 'office company building society work',
  'newspaper': 'newspaper news magazine paper subscription',
  'calendar': 'monthly subscription calendar event plan date',
  'envelope': 'post letter mail courier shagun donation',
  'square.grid.2x2': 'other misc miscellaneous general extra',
}

export function iconWords(text: string): string[] {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(word =>
    // Groceries and grocery, bills and bill are the same word.
    word.length > 4 && word.endsWith('ies') ? word.slice(0, -3) + 'y' : word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word)
}

const filler = new Set(['and', 'for', 'the', 'of', 'my', 'a', 'to', 'on', 'in'])
let index: { icon: string; own: string[]; group: string[] }[] | undefined

/** Best match first. An icon must match every word, or the most words possible when none matches all. */
export function search(text: string): string[] {
  const query = iconWords(text).filter(w => !filler.has(w))
  if (!query.length) return []
  const exact = rank(query, (word, known) => known === word ? 3 : known.startsWith(word) && word.length > 1 ? 2 : 0)
  // Only when nothing fits: allow one wrong, missing, extra or swapped letter.
  return exact.length ? exact : rank(query, (word, known) => word.length > 3 && oneSlip(word, known) ? 1 : 0)
}

function rank(query: string[], score: (word: string, known: string) => number) {
  index ??= iconGroups.flatMap(g => g.icons.map(icon => ({ icon, own: iconWords((icon + ' ' + (meaning[icon] ?? '')).replaceAll('.', ' ')), group: iconWords(g.name) })))
  const found = index.map(item => {
    // An icon's own words count more than its group's name, and its first words count most.
    const scores = query.map(word => Math.max(0, ...item.own.map((known, i) => { const s = score(word, known); return s * 200 - (s ? Math.min(i, 99) : 0) }), ...item.group.map(known => score(word, known))))
    return { icon: item.icon, matched: scores.filter(s => s > 0).length, score: scores.reduce((a, b) => a + b, 0) }
  }).filter(f => f.matched)
  const most = Math.max(0, ...found.map(f => f.matched))
  return found.filter(f => f.matched === most).sort((a, b) => b.score - a.score).map(f => f.icon)
}

function oneSlip(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  const x = a.slice(i), y = b.slice(i)
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || x.length > 1 && y.length > 1 && x[0] === y[1] && y[0] === x[1] && x.slice(2) === y.slice(2)
}
