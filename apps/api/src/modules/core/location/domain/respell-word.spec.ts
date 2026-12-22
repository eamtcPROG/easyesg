import { respellWord } from './respell-word';

/** Pairs read from the map data's own Russian and Romanian names of one place or street (task 292). */
const PAIRS: readonly (readonly [string, string])[] = [
  ['Штефан', 'ștefan'],
  ['чел', 'cel'],
  ['Маре', 'mare'],
  ['Колумна', 'columna'],
  ['Каля', 'calea'],
  ['Дечебал', 'decebal'],
  ['Михалча', 'mihalcea'],
  ['Хынку', 'hîncu'],
  ['Хынчешты', 'hîncești'],
  ['Индепенденцей', 'independenței'],
  ['Фынтынилор', 'fîntînilor'],
  ['Рышканы', 'rîșcani'],
  ['Измаил', 'izmail'],
  ['Александру', 'alexandru'],
  ['Букурешть', 'bucurești'],
  ['Пьетрарилор', 'pietrarilor'],
  ['Молдова', 'moldova'],
  ['Дрокия', 'drochia'],
];

describe('a Russian word respelled in Romanian', () => {
  it.each(PAIRS)('%s is %s', (russian, romanian) => {
    expect(respellWord(russian)).toBe(romanian);
  });

  it('writes the hard g before e and i, which Romanian spells gh', () => {
    expect(respellWord('Георге')).toBe('gheorghe');
    expect(respellWord('Унгены')).toBe('ungheni');
  });

  it('leaves a word that is not in Russian letters as it is', () => {
    expect(respellWord('Ștefan')).toBe('Ștefan');
    expect(respellWord('80/3')).toBe('80/3');
  });
});
