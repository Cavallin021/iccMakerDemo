import { palettes, type Palette } from './slideArt';

export interface DemoSong {
  title: string;
  category: string;
  palette: Palette;
  /** Cada item é um slide; cada slide é uma lista de versos. */
  slides: string[][];
}

// Letras originais escritas para a demonstração. Não pertencem a nenhum hinário.
export const demoSongs: DemoSong[] = [
  {
    title: '001 - Manhã de Esperança', category: 'LOUVOR', palette: palettes.ember,
    slides: [
      ['Raiou a manhã sobre o vale', 'e a noite ficou para trás', 'o canto que antes calava', 'agora se ergue em paz'],
      ['Cantaremos, cantaremos', 'com a alma desperta e sem temor', 'cada passo que daremos', 'será guiado pelo amor'],
    ],
  },
  {
    title: '002 - Caminho de Luz', category: 'LOUVOR', palette: palettes.ocean,
    slides: [
      ['Há um caminho de luz', 'que se abre diante de nós', 'quem anda nele não tropeça', 'pois ouve a mesma voz'],
      ['Luz que aquece o coração', 'luz que mostra a direção', 'seguiremos juntos', 'nesta canção'],
    ],
  },
  {
    title: '003 - Rio de Graça', category: 'ADORACAO', palette: palettes.ocean,
    slides: [
      ['Corre um rio de graça', 'mais profundo que o mar', 'quem dele se aproxima', 'aprende a descansar'],
      ['Lava, renova', 'tudo o que em mim cansou', 'rio de graça', 'que nunca secou'],
    ],
  },
  {
    title: '004 - Pão e Cálice', category: 'CEIA', palette: palettes.dusk,
    slides: [
      ['Em volta desta mesa', 'lembramos com gratidão', 'o corpo partido em entrega', 'o cálice da redenção'],
      ['Até que Ele volte', 'anunciaremos assim', 'o amor que não se esgota', 'e não terá fim'],
    ],
  },
  {
    title: '005 - Semeadores', category: 'DIZIMO', palette: palettes.forest,
    slides: [
      ['Somos semeadores', 'de um campo que é de Deus', 'o pouco em mãos abertas', 'multiplica-se nos céus'],
      ['Damos com alegria', 'o que primeiro recebemos', 'e a colheita do amanhã', 'juntos colheremos'],
    ],
  },
  {
    title: '006 - Pequenos Passos', category: 'INFANTIL', palette: palettes.ember,
    slides: [
      ['Pequenos passos, grandes sonhos', 'mãos unidas pra cantar', 'se eu cair, alguém me ajuda', 'e de novo eu vou tentar'],
      ['Pula, gira, bate palma', 'canta alto sem parar', 'quem é pequeno também pode', 'alegria espalhar'],
    ],
  },
  {
    title: '007 - Coro das Estações', category: 'CORAL', palette: palettes.violet,
    slides: [
      ['No inverno ou no verão', 'na chuva ou no sol', 'a mesma fidelidade', 'renova o nosso arrebol'],
      ['Cantam as estações', 'em vozes de louvor', 'tudo o que respira', 'celebra o Criador'],
    ],
  },
  {
    title: '008 - Abrigo Seguro', category: 'ADORACAO', palette: palettes.slate,
    slides: [
      ['Quando a tempestade vem', 'e o vento quer me levar', 'encontro abrigo seguro', 'no teu firme olhar'],
      ['És minha torre forte', 'meu porto e meu lugar', 'em ti eu permaneço', 'e posso descansar'],
    ],
  },
  {
    title: '009 - Nova Canção', category: 'LOUVOR', palette: palettes.violet,
    slides: [
      ['Uma nova canção', 'brotou no meu interior', 'não cabe mais em silêncio', 'precisa de voz e cor'],
      ['Erguei a voz, ó povo', 'com harpa e com tambor', 'o que era velho passou', 'tudo é novo no Senhor'],
    ],
  },
  {
    title: '010 - Mesa Posta', category: 'CEIA', palette: palettes.dusk,
    slides: [
      ['A mesa está posta', 'há lugar para você', 'ninguém fica de fora', 'quem tem sede vem beber'],
      ['Vinde todos, vinde', 'há pão para repartir', 'na mesa do Mestre', 'ninguém precisa pedir'],
    ],
  },
  {
    title: '011 - Mãos que Servem', category: 'LOUVOR', palette: palettes.forest,
    slides: [
      ['Mãos que servem sem cansar', 'pés que levam a paz', 'um coração que se doa', 'é o que o amor nos faz'],
      ['Ensina-nos a servir', 'como Tu serviste aqui', 'que o nosso maior trono', 'seja o lugar de servir'],
    ],
  },
  {
    title: '+++ - Bênção Final', category: 'CORAL', palette: palettes.slate,
    slides: [
      ['Que a paz te acompanhe', 'por onde quer que fores', 'que a graça te sustente', 'em meio às tuas dores'],
      ['Vai em paz, vai em paz', 'a bênção sobre ti', 'até que nos vejamos', 'outra vez aqui'],
    ],
  },
];

/** Seleção pendente do Studio, na ordem dos 7 blocos da apresentação. */
export const demoSelectionTitles = [
  '001 - Manhã de Esperança',
  '002 - Caminho de Luz',
  '009 - Nova Canção',
  '004 - Pão e Cálice',
  '005 - Semeadores',
  '008 - Abrigo Seguro',
  '+++ - Bênção Final',
];

export const demoNotices = [
  { title: 'Ensaio do coral', subtitle: 'Sábado, 16h · Salão principal', palette: palettes.violet },
  { title: 'Café da comunhão', subtitle: 'Logo após o culto · Todos convidados', palette: palettes.ember },
  { title: 'Retiro de jovens', subtitle: 'Inscrições abertas até o fim do mês', palette: palettes.forest },
];
