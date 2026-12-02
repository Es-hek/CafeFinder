// Search form: choosing a region hides the districts that are not in that region.
document.addEventListener('DOMContentLoaded', () => {
  const region = document.getElementById('region');
  const district = document.getElementById('district');
  if (!region || !district) return;
  const apply = () => {
    const r = region.value;
    district.querySelectorAll('optgroup').forEach((g) => { g.hidden = !!r && g.label !== r; g.disabled = g.hidden; });
    const sel = district.selectedOptions[0];
    if (r && sel && sel.dataset.region && sel.dataset.region !== r) district.value = '';
  };
  region.addEventListener('change', apply);
  apply();
});
