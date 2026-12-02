// Sample data (fictional cafe names, real Hong Kong districts). Loaded once, automatically, when the database is empty.
// The sample cafes belong to the demo developer account. Delete this file (and its use in server.js) to start empty.
// columns: name, address, district, seats, wifi, sockets, noise, priceRange, opensAt, closesAt, phone, description
const rows = [
  ['Harbour Study Lounge', '12 Queen\'s Road Central', 'Central & Western', 48, true, 'many', 'quiet', 3, '08:00', '23:00', '2521 0001', 'Long desks, a socket at every seat and a no-calls rule. Popular with HKU and exchange students.'],
  ['Sheung Wan Desk & Drip', '88 Hollywood Road', 'Central & Western', 30, true, 'many', 'quiet', 2, '08:30', '21:00', '2521 0002', 'Small and calm. Filter coffee, good for a focused morning.'],
  ['Causeway Common Table', '5 Lockhart Road', 'Wan Chai', 55, true, 'many', 'moderate', 2, '07:30', '22:00', '2522 0003', 'One big shared table, easy for group projects.'],
  ['North Point Night Owl', '31 King\'s Road', 'Eastern', 60, true, 'many', 'moderate', 1, '10:00', '02:00', '2523 0004', 'Open until 2am. The place to be during exam week.'],
  ['Stanley Seaside Reads', '2 Stanley Main Street', 'Southern', 40, true, 'few', 'quiet', 2, '09:00', '19:00', '2813 0005', 'Sea view and a bookshelf. A few sockets along the wall.'],
  ['Tsim Sha Tsui Library Cafe', '18 Nathan Road', 'Yau Tsim Mong', 70, true, 'many', 'quiet', 3, '08:00', '22:30', '2724 0006', 'Silent zone upstairs, private study booths on request.'],
  ['Mong Kok Buzz', '120 Argyle Street', 'Yau Tsim Mong', 25, true, 'none', 'lively', 1, '11:00', '23:00', '2395 0007', 'Loud and fun. Great for meeting friends, not for studying.'],
  ['Sham Shui Po Study Bean', '66 Fuk Wa Street', 'Sham Shui Po', 35, true, 'many', 'quiet', 1, '09:00', '22:00', '2386 0008', 'Cheap refills and a quiet back room.'],
  ['Kowloon City Quiet Corner', '9 Nam Kok Road', 'Kowloon City', 28, true, 'few', 'quiet', 1, '08:00', '20:00', '2382 0009', 'Neighbourhood cafe with a calm atmosphere.'],
  ['Kwun Tong Co-work Cafe', '77 Hoi Yuen Road', 'Kwun Tong', 65, true, 'many', 'moderate', 2, '08:00', '21:00', '2345 0010', 'Co-working feel, fast Wi-Fi, standing desks.'],
  ['Wong Tai Sin Tea & Textbooks', '4 Lung Cheung Road', 'Wong Tai Sin', 32, true, 'few', 'quiet', 1, '09:30', '21:30', '2326 0011', 'Milk tea and quiet tables next to the MTR.'],
  ['Tsuen Wan Focus Room', '4 Sai Lau Kok Road', 'Tsuen Wan', 45, true, 'many', 'quiet', 2, '08:00', '00:00', '2414 0012', 'Open until midnight, individual desk lamps.'],
  ['Sha Tin Riverside Study Cafe', '1 Sha Tin Centre Street', 'Sha Tin', 80, true, 'many', 'moderate', 2, '08:00', '22:00', '2692 0013', 'Large and bright, close to CUHK. Gets busy at lunch.'],
  ['Tai Po Lakeside Cafe', '10 Tai Wo Road', 'Tai Po', 36, false, 'few', 'quiet', 2, '09:00', '18:00', '2656 0014', 'Peaceful, but no Wi-Fi. Good for reading and writing offline.'],
  ['Tuen Mun Library Brew', '3 Tuen Mun Heung Sze Wui Road', 'Tuen Mun', 42, true, 'many', 'quiet', 1, '08:00', '21:00', '2459 0015', 'Next to the library, student discounts available.'],
  ['Lantau Slow Cafe', '3 Mui Wo Ferry Pier Road', 'Islands', 20, false, 'none', 'quiet', 2, '10:00', '17:00', '2984 0016', 'Slow coffee by the pier. A getaway rather than a study spot.'],
  ['Sai Kung Pier Coffee', '15 Sai Kung Waterfront', 'Sai Kung', 32, true, 'few', 'lively', 3, '09:00', '21:00', '2792 0017', 'Busy at weekends, nice for a break between study sessions.'],
  ['Yuen Long Late Study', '22 Castle Peak Road Yuen Long', 'Yuen Long', 50, true, 'many', 'moderate', 1, '12:00', '03:00', '2476 0018', 'Opens at noon and runs until 3am for night-time revision.']
];

// reviews: cafe name -> [username, rating, comment]
const reviewRows = {
  'Harbour Study Lounge': [['amy', 5, 'Sockets everywhere and very quiet. Worth the price.'], ['ben', 4, 'Great for long sessions, a bit expensive.'], ['chloe', 5, 'My favourite place for finals.']],
  'Sheung Wan Desk & Drip': [['david', 4, 'Calm and cosy. Seats fill up by 10am.']],
  'Causeway Common Table': [['amy', 4, 'Good for group work.'], ['ella', 3, 'Gets noisy in the evening.']],
  'North Point Night Owl': [['ben', 5, 'Open late, saved my exam week.'], ['david', 4, 'Cheap and open until 2am.']],
  'Tsim Sha Tsui Library Cafe': [['chloe', 5, 'Silent upstairs, perfect.'], ['ella', 5, 'Best study cafe I know.'], ['amy', 4, 'Pricey but worth it.']],
  'Mong Kok Buzz': [['ben', 2, 'Too loud, no sockets.']],
  'Sham Shui Po Study Bean': [['david', 4, 'Cheap and quiet back room.'], ['ella', 4, 'Good value.']],
  'Kwun Tong Co-work Cafe': [['amy', 4, 'Fast Wi-Fi.'], ['chloe', 3, 'Can be busy with meetings.']],
  'Sha Tin Riverside Study Cafe': [['ben', 4, 'Spacious and bright.'], ['david', 5, 'Right next to campus.']],
  'Tai Po Lakeside Cafe': [['ella', 3, 'Peaceful but no Wi-Fi.']]
};

const load = async (Cafe, Review, owner) => {
  const { regionOf } = require('./hk');
  const { toMin } = require('./options');
  let added = 0;
  for (const [name, address, district, seats, wifi, sockets, noise, priceRange, opensAt, closesAt, phone, description] of rows) {
    if (await Cafe.findByName(name)) continue;
    const openMin = toMin(opensAt);
    let closeMin = toMin(closesAt); if (closeMin <= openMin) closeMin += 1440;
    const res = await Cafe.insert({ name, address, district, region: regionOf(district), seats, wifi, sockets, noise, priceRange, opensAt, closesAt, openMin, closeMin, phone, description }, owner);
    added++;
    for (const [username, rating, comment] of reviewRows[name] || []) {
      await Review.save(res.insertedId, username, rating, comment);
    }
  }
  return added;
};

module.exports = { load };
