const root = 'https://raw.githubusercontent.com/stevanjazziel-ui/geoportal-riobamba/e8055213a4d078f85c35556b22bb683232bb6101/';
export function dataUrl(path) {
 const parts = path.split('/');
 return root + parts.map(encodeURIComponent).join('/');
}
export async function dataResponse(path, options) {
 const response = await fetch(dataUrl(path),options);
 if (!response.ok) throw Error('No se pudo cargar ' + path + ' (' + response.status + ').');
 return response;
}
