// Everything you can change without touching the design.
// Add up to 6 cards by copying one { ... } block. The pictures live in the img folder.
window.CONTENT = {
  to: 'bébé',
  from: 'Chen',

  cards: [
    {
      time: '10:00',
      title: 'Langsames Frühstücken',
      text: 'Café, Croissants, Rührei. Dazu Kerzen & sanfte Jazzmusik. Anschließender Spaziergang mit Nuri.',
      image: 'img/schlitten.webp',
      sound: 'coffee.mp3',   // plays when the picture is tapped
    },
    {
      time: 'Nachmittag',
      hours: [14, 15, 16],   // the marked squares, because there is no exact time
      title: 'Eislaufen',
      text: 'Wir schlittern auf rutschigem Eis und lachen, wenn wir fallen.',
      image: 'img/schlittschuhe.webp',
      sound: 'skating.mp3',
    },
    {
      time: '19:00',
      title: 'Essen im »Verliebt in\u00a0Giulia«',
      text: 'Mit vieeeel Knoblauch!',
      image: 'img/kranz.webp',
      sound: 'yeah.mp3',
    },
  ],

  // The two large numbers behind the tree.
  date: ['24', '12'],

  note: 'Das schönste Geschenk ist ein gesamter Tag mit dir!\u00a0♥',
  signature: 'Mwuahhh Rawwri\nund in Liebe,\ndein Julius',   // \n starts a new line

  // Hidden behind the bells in the lower right corner.
  secret: 'Und natürlich noch eine èl Verwöhnungszeit!',

  // The song in this folder. It starts with the first tap. Write '' for no music.
  music: 'musik.mp3',
  // The snow that is blown away when the page is touched for the first time.
  snow: 'snow.mp3',
  // Santa flies past after five full turns of the large snowflake.
  santa: 'santa.mp3',
  // The top present under the tree: the picture inside and the voice memo that plays with it.
  gift: 'img/wir.webp',
  memo: 'rawri.mp3',
  // The sounds of the bells and of the hat.
  ring: 'ring.mp3',
  hat: 'hohoho.mp3',
};
