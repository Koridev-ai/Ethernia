const MALE = ['Adán', 'Bruno', 'Carlos', 'Diego', 'Emilio', 'Felipe', 'Gael', 'Hugo', 'Iván', 'Julián', 'Leo', 'Mateo', 'Nico', 'Óscar', 'Pablo', 'Rafa', 'Sergio', 'Tomás', 'Uriel', 'Víctor'];
const FEMALE = ['Ana', 'Bea', 'Carla', 'Dana', 'Eva', 'Flor', 'Gala', 'Inés', 'Julia', 'Lía', 'Mara', 'Nora', 'Olga', 'Paula', 'Rosa', 'Sara', 'Tania', 'Vera', 'Yara', 'Zoe'];
const PREFIX = ['Al', 'Bel', 'Cor', 'Dun', 'El', 'Fal', 'Gor', 'Hel', 'Ir', 'Kar', 'Lor', 'Mor', 'Nor', 'Or', 'Ral', 'Sol', 'Tor', 'Val', 'Zan'];
const SUFFIX = ['dar', 'mir', 'wen', 'gard', 'heim', 'ton', 'ia', 'ora', 'burg', 'dor', 'vik', 'mar'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const randomName = (female) => pick(female ? FEMALE : MALE);
export const randomVillageName = () => pick(PREFIX) + pick(SUFFIX);
export const randomKingdomName = () => 'Reino de ' + pick(PREFIX) + pick(SUFFIX);
