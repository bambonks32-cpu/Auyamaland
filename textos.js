/* The site's own texts: everything players read that the server doesn't send. Edit freely, keep the quotes.
   Item names: the site uses lang/minecraft.json and lang/auyamaland.json when they exist (LEEME.md says where to
   get them); the names below are only the fallback. */
window.TXT = {
  /* the relic in one line, over its tooltip */
  reliquias_resumen: {
    wanderer: 'Reliquia de movilidad: corres más, saltas más y tu carrera se convierte en un golpe fuerte o en defensa.',
    stalker: 'Reliquia de sigilo: nadie te oye y pegas el doble por la espalda.',
    devils_compass: 'Reliquia de rastreo: te señala dónde está el jugador más cercano.',
    disabler: 'Reliquia de anulación: tus golpes apagan la reliquia y los objetos malditos del rival, y no lo dejan curarse con comida ni pociones.',
    dark_skull: 'Reliquia de daño en pareja: pegas más fuerte cerca de quien lleva la Calavera clara.',
    light_skull: 'Reliquia de defensa en pareja: aguantas mucho más cerca de quien lleva la Calavera oscura.',
    second_life: 'Reliquia de supervivencia: te salva de morir, como un tótem que se recarga.',
    berserker: 'Reliquia de daño: pegas mucho más fuerte por unos segundos y después quedas débil.',
    blood_pact: 'Reliquia de apoyo: proteges a otro jugador y lo pagas con tu comida.'
  },
  /* what each relic does, as a game tooltip: blocks of [when, how long (or ''), [effects]]. Shown on discovered relics only. Seconds and blocks are the season world's
     relic-tuning.txt values: change them here if they change there. Never hint at hidden interactions. */
  reliquias: {
    wanderer: [
      ['Pasivo', '', ['Impulso de salto II', 'Doble salto en el aire', 'Sin daño por caída']],
      ['Al moverte: acumulas carga', 'se llena en 12 s', ['Hasta +40% de velocidad', 'Quieto, la carga se pierde en 5 s']],
      ['Al golpear con carga', 'un golpe', ['Hasta +100% de daño', 'Gasta toda la carga']],
      ['Al recibir un golpe o detenerte con carga', '10 s', ['Hasta Resistencia III', 'No recibes retroceso', 'Gasta toda la carga']]
    ],
    stalker: [
      ['Pasivo', 'mientras la lleves', ['+15% de velocidad', 'Nadie oye nada de lo que haces', '+100% de daño por la espalda', 'Tus pociones de invisibilidad duran el doble y no dejan partículas']],
      ['Efectos secundarios', 'mientras la lleves', ['Bordes de la vista oscurecidos']]
    ],
    devils_compass: [
      ['Al darle el cráneo de un jugador (clic derecho, cráneo en la mano principal)', '2 min por cráneo', ['Apunta a donde estaba el jugador más cercano', 'Alcance: 100 bloques', 'Se actualiza cada 10 s, más lento en invierno']],
      ['Efectos secundarios', 'mientras rastrea y 30 s más', ['Brillas a la vista de todos']],
      ['Límites', '', ['No indica la distancia', 'No funciona en el Nether']]
    ],
    disabler: [
      ['Al golpear a un jugador', '45 s', ['Desactiva su reliquia', 'Desactiva casi todos sus objetos malditos']],
      ['Además', '8 s', ['No puede comer ni beber pociones']],
      ['Recarga', '15 s', []]
    ],
    dark_skull: [
      ['Con la Calavera clara a 60 bloques o menos', 'mientras dure la unión', ['+50% de daño cuerpo a cuerpo']],
      ['Efectos secundarios', 'mientras dure la unión', ['No puedes quitarte la calavera', 'Si uno de los dos muere, muere el otro']],
      ['Al romperse la unión', '30 s', ['Las calaveras no se pueden poner ni quitar']]
    ],
    light_skull: [
      ['Con la Calavera oscura a 60 bloques o menos', 'mientras dure la unión', ['+6 corazones extra, se rellenan cada 6 s', 'Resistencia I']],
      ['Efectos secundarios', 'mientras dure la unión', ['No puedes quitarte la calavera', 'Si uno de los dos muere, muere el otro']],
      ['Al romperse la unión', '30 s', ['Las calaveras no se pueden poner ni quitar']]
    ],
    second_life: [
      ['Al recibir un golpe mortal', 'al instante', ['Recuperas toda la vida', 'Empuja a todos a 5 bloques o menos']],
      ['Después', '15 s', ['Resistencia II', '+6 corazones extra']],
      ['Recarga', 'mínimo 15 s', ['Recibe otra herida y recupera toda la vida']],
      ['Límites', '', ['No te salva del vacío']]
    ],
    berserker: [
      ['Al activar (clic derecho)', '16 s', ['+75% de daño cuerpo a cuerpo', 'Velocidad I', 'No recibes retroceso', 'Tus golpes no causan retroceso']],
      ['Al finalizar', '15 s', ['Lentitud II', 'Debilidad II', 'La leche no los quita']],
      ['Recarga', '15 s después de finalizar', []]
    ],
    blood_pact: [
      ['Al unirte a un jugador (clic derecho sobre esa persona)', 'hasta romper el pacto', ['Recibe 50% menos de daño', 'Tú ganas Resistencia II', 'Alcance: 35 bloques']],
      ['Efectos secundarios: cada golpe que recibe', '3 s', ['Lentitud II', 'Gastas comida; sin comida no hay protección']],
      ['El pacto se rompe si', '', ['Golpeas a tu compañero', 'Lo sueltas (agachado + clic derecho)', 'Otro jugador se equipa el pergamino']],
      ['Recarga al romperse', '60 s', []]
    ]
  },

  /* the season bar and the clock: what each night brings: [hour, what, one line on what it is] */
  noches: {
    1: [['9:00pm', 'Airdrop cerca del spawn', 'Cae un cofre. Sus coordenadas se anuncian 30 minutos antes.']],
    2: [['7:00pm', '5 librerías por mesa', 'Cada mesa recupera 5 librerías alrededor.']],
    3: [['9:00pm', 'Airdrop', 'Cae un cofre con monstruos alrededor. Sus coordenadas se anuncian 30 minutos antes.']],
    4: [['9:00pm', 'El arsenal se llena', 'El arsenal se reconstruye y se llena. Se anuncia 10 minutos antes, con coordenadas.']],
    5: [],
    6: [['7:00pm', 'Se abre el Nether', 'El portal anunciado se enciende. Lleva a una zona amurallada.'], ['7:00pm', '15 librerías por mesa', 'Cada mesa recupera 15 librerías alrededor.']],
    7: [],
    8: [['9:00pm', 'El arsenal se llena', 'El arsenal se reconstruye y se llena. Se anuncia 10 minutos antes, con coordenadas.']],
    9: [['7:00pm', 'El Nether se mueve', 'La zona amurallada del Nether cambia de lugar. Quien esté dentro pasa a la nueva.']],
    10: [['10:00pm', 'Airdrop', 'Cae un cofre con monstruos alrededor. Sus coordenadas se anuncian una hora antes.']],
    11: [['7:00pm', 'Se publica el colapso', 'Se anuncia hacia dónde se va a cerrar el mundo.']],
    12: [['7:00pm', 'El borde avanza a 1530', 'Se cierra durante dos horas hacia el centro del colapso. El portal queda fuera.'], ['7:00pm', 'Se cierra el Nether', 'Para siempre. Quien esté dentro vuelve al mundo.'], ['10:00pm', 'El arsenal se llena por última vez', 'Último llenado del arsenal.']],
    13: [['8:00pm', 'El borde avanza a 1150', 'Durante dos horas. El arsenal queda fuera.'], ['11:00pm', 'El borde avanza a 900', 'Durante dos horas. El spawn queda fuera y pasa al centro del colapso.']],
    14: [['8:00pm', 'El borde avanza a 720', 'Durante dos horas. La isla queda fuera.'], ['10:00pm', 'La última noche', 'El borde cae a 550 de golpe y ya nadie reaparece. Gana el último en pie.']]
  },
  final: ['8:00pm: El borde avanza a 720', '10:00pm: Cae a 550 de golpe y nadie reaparece', '10:15pm: Último momento para entrar con vida', '10:46pm: El borde llega a 100', 'Gana el último en pie. Quien muere, también su sombra, mira como espectador.'],

  mesas: { island: 'La mesa de la isla', beacon: 'La mesa del faro' },
  direcciones: { north: 'norte', north_east: 'noreste', east: 'este', south_east: 'sureste', south: 'sur', south_west: 'suroeste', west: 'oeste', north_west: 'noroeste' },
  biomas: {
    'minecraft:plains': 'Llanura', 'minecraft:sunflower_plains': 'Llanura de girasoles', 'minecraft:forest': 'Bosque', 'minecraft:flower_forest': 'Bosque de flores',
    'minecraft:birch_forest': 'Bosque de abedules', 'minecraft:dark_forest': 'Bosque oscuro', 'minecraft:taiga': 'Taiga', 'minecraft:snowy_taiga': 'Taiga nevada',
    'minecraft:giant_tree_taiga': 'Taiga de árboles gigantes', 'minecraft:swamp': 'Pantano', 'minecraft:jungle': 'Jungla', 'minecraft:desert': 'Desierto',
    'minecraft:savanna': 'Sabana', 'minecraft:badlands': 'Tierras baldías', 'minecraft:mountains': 'Montañas', 'minecraft:snowy_tundra': 'Tundra nevada',
    'minecraft:river': 'Río', 'minecraft:beach': 'Playa', 'minecraft:wooded_hills': 'Colinas boscosas', 'minecraft:mushroom_fields': 'Campos de hongos',
    'minecraft:ocean': 'Océano', 'minecraft:deep_ocean': 'Océano profundo', 'minecraft:warm_ocean': 'Océano cálido', 'minecraft:lukewarm_ocean': 'Océano templado',
    'minecraft:deep_lukewarm_ocean': 'Océano templado profundo', 'minecraft:cold_ocean': 'Océano frío', 'minecraft:deep_cold_ocean': 'Océano frío profundo', 'minecraft:frozen_ocean': 'Océano congelado',
    'minecraft:deep_frozen_ocean': 'Océano congelado profundo', 'minecraft:desert_hills': 'Colinas del desierto', 'minecraft:desert_lakes': 'Lagos del desierto', 'minecraft:wooded_mountains': 'Montañas boscosas',
    'minecraft:gravelly_mountains': 'Montañas de grava', 'minecraft:modified_gravelly_mountains': 'Montañas de grava escarpadas', 'minecraft:mountain_edge': 'Borde de montaña', 'minecraft:birch_forest_hills': 'Colinas de abedules',
    'minecraft:tall_birch_forest': 'Bosque de abedules altos', 'minecraft:tall_birch_hills': 'Colinas de abedules altos', 'minecraft:dark_forest_hills': 'Colinas del bosque oscuro', 'minecraft:taiga_hills': 'Colinas de taiga',
    'minecraft:taiga_mountains': 'Montañas de taiga', 'minecraft:giant_tree_taiga_hills': 'Colinas de taiga de árboles gigantes', 'minecraft:giant_spruce_taiga': 'Taiga de abetos gigantes', 'minecraft:giant_spruce_taiga_hills': 'Colinas de taiga de abetos gigantes',
    'minecraft:snowy_taiga_hills': 'Colinas de taiga nevada', 'minecraft:snowy_taiga_mountains': 'Montañas de taiga nevada', 'minecraft:snowy_mountains': 'Montañas nevadas', 'minecraft:ice_spikes': 'Picos de hielo',
    'minecraft:snowy_beach': 'Playa nevada', 'minecraft:frozen_river': 'Río congelado', 'minecraft:swamp_hills': 'Colinas del pantano', 'minecraft:jungle_hills': 'Colinas de la jungla',
    'minecraft:jungle_edge': 'Borde de la jungla', 'minecraft:modified_jungle': 'Jungla escarpada', 'minecraft:modified_jungle_edge': 'Borde de la jungla escarpada', 'minecraft:bamboo_jungle': 'Jungla de bambú',
    'minecraft:bamboo_jungle_hills': 'Colinas de jungla de bambú', 'minecraft:savanna_plateau': 'Meseta de sabana', 'minecraft:shattered_savanna': 'Sabana fragmentada', 'minecraft:shattered_savanna_plateau': 'Meseta de sabana fragmentada',
    'minecraft:badlands_plateau': 'Meseta de tierras baldías', 'minecraft:wooded_badlands_plateau': 'Meseta boscosa de tierras baldías', 'minecraft:eroded_badlands': 'Tierras baldías erosionadas', 'minecraft:modified_badlands_plateau': 'Meseta de tierras baldías escarpada',
    'minecraft:modified_wooded_badlands_plateau': 'Meseta boscosa de tierras baldías escarpada', 'minecraft:stone_shore': 'Costa rocosa', 'minecraft:mushroom_field_shore': 'Costa de hongos',
    'traverse:autumnal_woods': 'Bosque otoñal', 'traverse:woodlands': 'Arboleda', 'traverse:mini_jungle': 'Jungla pequeña', 'traverse:rolling_hills': 'Colinas onduladas',
    'traverse:coniferous_forest': 'Bosque de coníferas', 'traverse:lush_swamp': 'Pantano frondoso', 'traverse:desert_shrubland': 'Matorral desértico', 'traverse:arid_highlands': 'Tierras altas áridas',
    'traverse:autumnal_wooded_hills': 'Colinas otoñales', 'traverse:cliffs': 'Acantilados', 'traverse:coniferous_wooded_hills': 'Colinas de coníferas', 'traverse:high_coniferous_forest': 'Bosque alto de coníferas',
    'traverse:meadow': 'Pradera', 'traverse:plains_plateau': 'Meseta de llanura', 'traverse:rocky_edge': 'Borde rocoso', 'traverse:snowy_coniferous_forest': 'Bosque de coníferas nevado',
    'traverse:snowy_coniferous_wooded_hills': 'Colinas de coníferas nevadas', 'traverse:snowy_cliffs': 'Acantilados nevados', 'traverse:snowy_high_coniferous_forest': 'Bosque alto de coníferas nevado', 'traverse:wooded_island': 'Isla boscosa',
    'traverse:wooded_plateau': 'Meseta boscosa',
    'lakeside:warm_lake': 'Lago cálido', 'lakeside:cold_lake': 'Lago frío', 'lakeside:mountain_lake': 'Lago de montaña', 'lakeside:jungle_lake': 'Lago de jungla',
    'lakeside:forest_island': 'Isla de bosque', 'lakeside:taiga_island': 'Isla de taiga', 'lakeside:jungle_island': 'Isla de jungla',
    'riverredux:carved_river': 'Río tallado', 'riverredux:gravelly_river': 'Río de grava', 'riverredux:sandy_river': 'Río arenoso', 'riverredux:tropical_river': 'Río tropical'
  },
  efectos: {
    speed: 'Velocidad', slowness: 'Lentitud', haste: 'Prisa minera', mining_fatigue: 'Fatiga minera', strength: 'Fuerza', instant_health: 'Curación instantánea',
    instant_damage: 'Daño instantáneo', jump_boost: 'Impulso', nausea: 'Náuseas', regeneration: 'Regeneración', resistance: 'Resistencia',
    fire_resistance: 'Resistencia al fuego', water_breathing: 'Respiración acuática', invisibility: 'Invisibilidad', blindness: 'Ceguera',
    night_vision: 'Visión nocturna', hunger: 'Hambre', weakness: 'Debilidad', poison: 'Veneno', wither: 'Descomposición', health_boost: 'Vida extra',
    absorption: 'Absorción', saturation: 'Saturación', glowing: 'Luminiscencia', levitation: 'Levitación', luck: 'Suerte', unluck: 'Mala suerte',
    slow_falling: 'Caída lenta', conduit_power: 'Poder del conducto', dolphins_grace: 'Gracia de delfín', bad_omen: 'Mal presagio', hero_of_the_village: 'Héroe de la aldea'
  },
  /* fallback item names; lang files win */
  objetos: {
    'minecraft:bow': 'Arco', 'minecraft:crossbow': 'Ballesta', 'minecraft:trident': 'Tridente', 'minecraft:shield': 'Escudo', 'minecraft:arrow': 'Flecha',
    'minecraft:bread': 'Pan', 'minecraft:apple': 'Manzana', 'minecraft:golden_apple': 'Manzana dorada', 'minecraft:enchanted_golden_apple': 'Manzana dorada encantada',
    'minecraft:golden_carrot': 'Zanahoria dorada', 'minecraft:cooked_beef': 'Filete', 'minecraft:cooked_porkchop': 'Chuleta de cerdo cocinada', 'minecraft:cooked_chicken': 'Pollo asado',
    'minecraft:baked_potato': 'Patata asada', 'minecraft:torch': 'Antorcha', 'minecraft:diamond': 'Diamante', 'minecraft:iron_ingot': 'Lingote de hierro',
    'minecraft:gold_ingot': 'Lingote de oro', 'minecraft:netherite_ingot': 'Lingote de netherita', 'minecraft:emerald': 'Esmeralda', 'minecraft:lapis_lazuli': 'Lapislázuli',
    'minecraft:quartz': 'Cuarzo del Nether', 'minecraft:coal': 'Carbón', 'minecraft:charcoal': 'Carbón vegetal', 'minecraft:stick': 'Palo', 'minecraft:string': 'Cuerda',
    'minecraft:book': 'Libro', 'minecraft:enchanted_book': 'Libro encantado', 'minecraft:bucket': 'Cubo', 'minecraft:water_bucket': 'Cubo de agua',
    'minecraft:lava_bucket': 'Cubo de lava', 'minecraft:milk_bucket': 'Cubo de leche', 'minecraft:flint_and_steel': 'Mechero', 'minecraft:compass': 'Brújula',
    'minecraft:clock': 'Reloj', 'minecraft:map': 'Mapa', 'minecraft:filled_map': 'Mapa', 'minecraft:cobblestone': 'Roca', 'minecraft:crafting_table': 'Mesa de crafteo',
    'minecraft:furnace': 'Horno', 'minecraft:chest': 'Cofre', 'minecraft:skeleton_skull': 'Cráneo del caído', 'minecraft:potion': 'Poción',
    'minecraft:splash_potion': 'Poción arrojadiza', 'minecraft:obsidian': 'Obsidiana', 'minecraft:tnt': 'Dinamita', 'minecraft:ender_eye': 'Ojo de ender',
    'auyamaland:activation_core': 'Núcleo de activación', 'auyamaland:quartz_lapis': 'Amalgama mágica', 'auyamaland:xp_tome': 'Tomo de experiencia',
    'auyamaland:xp_crystal': 'Cristal de experiencia', 'auyamaland:wanderer': 'Errante', 'auyamaland:stalker': 'Acechador', 'auyamaland:devils_compass': 'Brújula del diablo',
    'auyamaland:disabler': 'Silenciador', 'auyamaland:dark_skull': 'Calavera oscura', 'auyamaland:light_skull': 'Calavera clara', 'auyamaland:second_life': 'Segunda vida',
    'auyamaland:berserker': 'Berserker', 'auyamaland:blood_pact': 'Pacto de sangre', 'auyamaland:breach_sword': 'Espada rota antigua',
    'auyamaland:consecutive_sword': 'Espada dentada antigua', 'auyamaland:raiders_axe': 'Hacha voraz antigua', 'auyamaland:phase_pickaxe': 'Pico de fase',
    'auyamaland:nightstalker_helmet': 'Careta del acechador nocturno', 'auyamaland:close_bow': 'Arco compacto', 'auyamaland:heavy_boots': 'Botas pesadas',
    'auyamaland:mask': 'Rostro robado', 'musketmod:musket': 'Mosquete', 'musketmod:cartridge': 'Cartucho'
  },
  materiales: { wooden: 'de madera', stone: 'de piedra', iron: 'de hierro', golden: 'de oro', diamond: 'de diamante', netherite: 'de netherita', leather: 'de cuero', chainmail: 'de malla' },
  piezas: { sword: 'Espada', pickaxe: 'Pico', axe: 'Hacha', shovel: 'Pala', hoe: 'Azada', helmet: 'Casco', chestplate: 'Peto', leggings: 'Grebas', boots: 'Botas' }
};
