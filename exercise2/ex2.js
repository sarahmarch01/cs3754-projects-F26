import Animal from './animal';

export const term = "Fall 2026";
/**
 * pointer class defines fields x, y, getx, gety, length
 * and class name.
 * class name is static field, so it stays the same no matter what
 * length has condition to check value of y field to return default or not
 */
export class Point {
    static className = 'PointClass';
    constructor(x = 0, y = 0) {
        this._x = x;
        this._y = y;
    }

    get x() {
        return this._x;
    }
    get y() {
        return this._y;
    }
    length() {
        return this._y = 0 ? 0 : Math.sqrt(this._x * this._x + this._y * this._y);
    }
    className() {
        return this.className;
    }
}

/**
 * create cat instance from imported superclass animal
 * define speak function passed in constructor, calls function with 
 * meow when runs
 */
export class Cat extends Animal{
    constructor(speakfunction){
        super();
        this.speakfunction = speakfunction;
    }
    speak() {
        this.speakfunction('meow');
    }
}
/**
 * creates class counter with constructor that takes a vale
 * has 2 functions incrementor() increments value
 * getIncrementor is a getter for a function, so returns function call
 */
export class Counter {
    constructor(value){
        this.value = value;
    }
    incrementor() {
        this.value++;
    }
    getIncrementer() {
        return () => this.incrementor();
    }

}
/**
 * essentially putting a property on a string, so 
 * if used string.green returns green around the string
 * that calls the function
 */
String.prototype.__defineGetter__('green', function() {
    //this.String
    return `<GREEN>${this}</GREEN>`;
});
export function thirdOrderAdd(a) {
    return function(b) {
        return function(c) {
            return a + b + c;
        };
    };
}
/**
 * higher order function essentially takes a function as an 
 * argument and returnssome computaton on that function
 */
export function twiceAsMuch(f) {
    return function (x) {
        return 2 * f(x);
    };
}
/**
 * a function that returns true or false so that filter 
 * can be used
 */
export function oddfilter(odd){
    return odd % 2 === 1;
}
/**
 * called with a mod m return function returns true or false
 * to filter or elements that are divisible by m
 */
export function hocmodfilter(a) {
    return function (m){
        return m % a === 0;
    };
}
/**
 * another counter that has increment and getter functions
 */
export class makeCounter {
    constructor(a){
        this._a = a;
    }
    get() {
        return this._a;
    }
    increment() {
        return this._a++;
    }

}

//arrays of states and counter to keep track of index for recursivity
let active;
let currentState = 0;
/**
 * useState basically takes a init value  for th state
 * index has hook position where the state belongs
 * if the state at that index has not been initialized then assign the init val
 * function set state is a setter that updates to a new value at index, 
 * increment current
 * return the state and the setter
 *  
 */
export function useState(val){
    const index = currentState;

    if (index >= active.length) active[index] = val;

    function setState(new_val)  {
        active[index] = new_val;
    }
    currentState++;
    return [active[index], setState];
}
/**
 * gives each component states array
 * saves previously active, switches state to current, reset hook to 0
 * after its done restores to previous so states do not affect the other
 */
export function reactify(fun) {
    const states = [];

    return function (props) {
        const oldStates = active;
        const oldCurrentState = currentState;

        active = states;
        currentState = 0;

        const result = fun(props);

        active = oldStates;
        currentState = oldCurrentState;

        return result;
    };
}
//export const [state, setState] = useState(initialState);
