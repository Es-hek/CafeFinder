// Hong Kong regions -> the 18 districts. One list, used by the forms, the search and the validation.
const REGIONS = {
  'Hong Kong Island': ['Central & Western', 'Wan Chai', 'Eastern', 'Southern'],
  'Kowloon': ['Yau Tsim Mong', 'Sham Shui Po', 'Kowloon City', 'Wong Tai Sin', 'Kwun Tong'],
  'New Territories': ['Kwai Tsing', 'Tsuen Wan', 'Tuen Mun', 'Yuen Long', 'North', 'Tai Po', 'Sha Tin', 'Sai Kung', 'Islands']
};

const regionOf = (district) =>
  Object.keys(REGIONS).find((r) => REGIONS[r].includes(district)) || null;

module.exports = { REGIONS, regionOf };
