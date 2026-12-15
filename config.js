/* Configuración de la web. Se edita a mano y generar.py no la toca. */
window.ACADEMIA_CONFIG = {
  /* Dirección directa del archivo de cada video (MP4 H.264 recomendado),
     o enlace de Vimeo o YouTube.
     Vacía significa pendiente de publicación. Los subtítulos se buscan junto al video
     con el mismo nombre y extensión .vtt */
  videos: {
    1: 'https://vimeo.com/1254608788/d4986cb7ff',
    2: 'https://vimeo.com/1254572175/97b34ddf0b',
    3: 'https://vimeo.com/1254573313/c8635615a6',
    4: 'https://vimeo.com/1254575396/4cc9d6d6a9',
    5: 'https://vimeo.com/1254580319/3764802d50',
    6: 'https://vimeo.com/1254583506/6f347f75e2',
    7: 'https://vimeo.com/1254604813/82659a70e1',
    8: 'https://vimeo.com/1254598983/156f6fb5f7',
    9: 'https://vimeo.com/1254606473/624a4e76ae',
    10: 'https://vimeo.com/1254600189/e0760612a7'
  },
  /* Miniatura de cada video de Vimeo (la de YouTube sale sola). Si falta, se muestra el número. */
  miniaturas: {
    1: 'https://i.vimeocdn.com/video/2236483720-2cfb42a7d477acfea73c30a67588af1a2a7e7ad7bc6aa74925c7d003b9e9c4fb-d_1280?region=us',
    2: 'https://i.vimeocdn.com/video/2236435771-50389ecf560f3b65e9d3a4fed8631b0b4510d7ac35d98a9154445a0b61ad537e-d_1280?region=us',
    3: 'https://i.vimeocdn.com/video/2236437375-fa377dced9edb4da288790da06b1842f7a31cbb0bf61fc5f802736f75c5f54e4-d_1280?region=us',
    4: 'https://i.vimeocdn.com/video/2236441963-0915dc7623806dda50c5f128a9fad6af46de4d2a417f28ea5e189c1148f8587b-d_1280?region=us',
    5: 'https://i.vimeocdn.com/video/2236446389-09cb978c2b333e857e349c6aba7960959bd1fc056358dbf0ef17bb46363a7341-d_1280?region=us',
    6: 'https://i.vimeocdn.com/video/2236451367-b9d6988d5e16236d5b1af0ccd8e9b651e1719ce5cecf094cee709af328c7a48d-d_1280?region=us',
    7: 'https://i.vimeocdn.com/video/2236479109-a114d83d99c2e01d10692f07e69cfb7e3c318ba71bc248a86be78bf75d3b39ce-d_1280?region=us',
    8: 'https://i.vimeocdn.com/video/2236470828-00b24f47d2dc76d45cf16fc8307d4a1e32e32816108de832656b6aefba03165d-d_1280?region=us',
    9: 'https://i.vimeocdn.com/video/2236482662-569e43b8b5d69abd851001b8543b100bc7c1cdb3900b99912afcddc4041a5b6e-d_1280?region=us',
    10: 'https://i.vimeocdn.com/video/2236473544-d0e14f73d89d2769509fca1f9e62cfec2ecf3eac36394769e79b7763b5778385-d_1280?region=us'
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
