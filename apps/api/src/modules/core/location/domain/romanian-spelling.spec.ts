import { isInRussianLetters, respellInRomanian } from './romanian-spelling';

describe('an address typed in Russian', () => {
  it('is known by its letters', () => {
    expect(isInRussianLetters('ул. Колумна 162')).toBe(true);
    expect(isInRussianLetters('Strada Columna 162')).toBe(false);
  });

  it('drops the word for street, town and house, which the search does not need', () => {
    expect(respellInRomanian('г. Кишинёв, ул. Колумна, д. 162')).toBe('chisinau columna 162');
  });

  it('names the other kinds of street in Romanian', () => {
    expect(respellInRomanian('бульвар Дачия 80/3')).toBe('bulevardul dacia 80/3');
    expect(respellInRomanian('пер. Дечебал 1')).toBe('stradela decebal 1');
  });

  it('names the months in Romanian', () => {
    expect(respellInRomanian('31 августа 1989')).toBe('31 august 1989');
  });

  it('reads a town whose Russian name is another word', () => {
    expect(respellInRomanian('Дечебал 13 Бельцы')).toBe('decebal 13 balti');
    expect(respellInRomanian('Оргеев')).toBe('orhei');
  });

  it('reads a street whose Russian name is a translation, or is in another case', () => {
    expect(respellInRomanian('улица Мира 15')).toBe('pacii 15');
    expect(respellInRomanian('ул. Михая Эминеску 5')).toBe('mihai eminescu 5');
  });

  it('keeps what was typed in Romanian beside it', () => {
    expect(respellInRomanian('Strada Columna 162 Кишинев')).toBe('strada columna 162 chisinau');
  });
});
