/* Configuración de la web. Se edita a mano y generar.py no la toca. */
window.ACADEMIA_CONFIG = {
  /* Dirección directa del archivo de cada video (MP4 H.264 recomendado).
     Vacía significa pendiente de publicación. Los subtítulos se buscan junto al video
     con el mismo nombre y extensión .vtt */
  videos: {
    1: 'https://youtu.be/Y1lL2AxtSeo',
    2: 'https://youtu.be/lcI4kASYVoQ',
    3: 'https://youtu.be/zWULh_Q75y8',
    4: 'https://youtu.be/ylXNtxkCY00',
    5: 'https://youtu.be/pk5ZVvTK-dw',
    6: 'https://youtu.be/GbLGNBixSjU',
    7: 'https://youtu.be/mtewIEdsqXI',
    8: 'https://youtu.be/0iP1ZP_NsNg',
    9: 'https://youtu.be/HWFRLmsxtx8',
    10: 'https://youtu.be/OjXP9fhHmgY'
  },
  /* Los cortes finales ya traen subtítulos dentro de la imagen. La pista .vtt queda disponible
     en el menú del reproductor. Con true se muestra desde el comienzo. */
  subtitulosAlAbrir: false,
  asistente: {
    /* 'auto', 'local', 'proxy' o 'claude' (solo dentro de claude.ai) */
    proveedor: 'auto',
    /* Dirección del servidor propio que conversa con un modelo. Aquí nunca va una clave. */
    url: ''
  }
};
