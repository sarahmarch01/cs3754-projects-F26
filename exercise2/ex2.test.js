import { vi, test, expect } from 'vitest';
import {
  term,
  Point,
  Counter,
  Cat,
  thirdOrderAdd,
  twiceAsMuch as theDoubler,
  oddfilter,
  hocmodfilter,
  makeCounter,
  useState,
  reactify,
} from './ex2.js';
import Animal from './animal.js';

test('has a string constant named term', () => {
  expect(term).toBe('Fall 2026');
});

/* Read the expectations in the tests below and construct a Point
 * class, using ES6 syntax, that makes the tests below pass.
 */
test('exports a Point class with certain properties', () => {
  const a = Math.round(20 * Math.random());
  const b = Math.round(20 * Math.random());
  let p = new Point(a, b);
  expect(p.constructor.name).toBe('Point'); // constructor prop is 'Point'
  expect(Object.getPrototypeOf(p)).toBe(Point.prototype); // is a proper class

  expect(p.x).toBe(a); // has getters for x and y
  expect(p.y).toBe(b);

  expect(() => {
    p.x = 3;
  }).toThrow(); // but doesn't have setters
  expect(() => {
    p.x = 4;
  }).toThrow();
  expect(p.length()).toBe(Math.sqrt(a * a + b * b)); // has a length() method
  expect(Point.className).toBe('PointClass'); // has a static variable called 'className'

  expect(new Point().x).toBe(0); // has proper default values for constructor arguments
  expect(new Point().y).toBe(0);
  expect(new Point().length()).toBe(0);
});

/*
 * The following tests that you know how to import a class ("Animal") from ./animal.js
 * and can create a subclass of it with some required properties, see below.
 */
test('that Cat has required properties', () => {
  expect(Cat).toBeInstanceOf(Function);
  expect(Object.getPrototypeOf(Cat)).toBe(Animal); // subclass of Animal
  const speakfunction = vi.fn(); // a mock function
  const cat = new Cat(speakfunction); // that its constructor can receive a function and remember it
  expect(cat.constructor.name).toBe('Cat'); // that its constructor has the proper name

  cat.speak(); // that speak() calls the speakfunc function passed to the constructor
  expect(speakfunction).toHaveBeenCalledWith('meow');
});

/*
 * Test that a class can return a properly bound function.
 */
test('that Counter can return a properly bound function', () => {
  let c = new Counter(42); // counter should remember the value passed to constructor
  expect(c.value).toBe(42); // counter should have a field or getter 'value'
  let incrementer = c.getIncrementer(); // should return a function that, when called, increments the value
  // hint: this is easily implemented with an arrow function (which eliminates the need
  // to capture or bind 'this')
  let rnd = Math.round(Math.random() * 20);
  for (let i = 0; i < rnd; i++) {
    incrementer(); // function is called with target, so it better be bound to c
  }
  expect(c.value).toBe(42 + rnd);
});

/* Add a getter for .green to String.
 * Note: in general, be very careful to add properties to the prototypes of standard
 * types such as Object, String, and Array.  Particularly in large projects that use
 * many components, it's generally a bad idea.
 *
 * We include it here to demonstrate the technique.
 * Hint: use __defineGetter__ on the String.prototype
 */
test('that strings now have a .green prototype', () => {
  expect('abc'.green).toBe('<GREEN>abc</GREEN>');
  expect(''.green).toBe('<GREEN></GREEN>');
  expect(Object().green).toBeUndefined();
});

/*
 * Let's have some fun with higher-order functions.
 */
test('higher order functions (1)', () => {
  /* 'thirdOrderAdd' takes an first argument and returns a function
   * that takes a second argument and returns a function that takes
   * a third argument and returns the sum of all three.
   */
  const f = thirdOrderAdd(2);
  expect(f).toBeInstanceOf(Function);
  const fa = f(3);
  expect(fa).toBeInstanceOf(Function);
  expect(fa(5)).toBe(10);
});

test('higher order functions (2)', () => {
  // it should work for any a, b, c
  const a = Math.round(20 * Math.random());
  const b = Math.round(20 * Math.random());
  const c = Math.round(20 * Math.random());
  expect(thirdOrderAdd(a)(b)(c)).toBe(a + b + c);
});

test('higher order functions (3)', () => {
  /*
   * theDoubler takes a function and returns a single-argument function that
   * returns twice what the original function returned.
   */
  function f(x) {
    return x * x;
  }
  let g = theDoubler(f);
  expect(g(9)).toBe(162);
  expect(theDoubler((x) => x - 4)(9)).toBe(10);
  g = theDoubler(g);
  g = theDoubler(g);
  expect(g(3)).toBe(72);
});

/* oddfilter is function that can be passed to Array.filter to filter
 * out all odd elements in the array. */
test('that the oddfilter function filters (retains) odd numbers', () => {
  let one2twenty = [...Array(20).keys()];
  let odds = one2twenty.filter(oddfilter);

  expect(odds).toHaveLength(10);
  expect(odds).toEqual([...Array(10).keys()].map((x) => 2 * x + 1));
});

/* hocmodfilter is function that can be called with a modulo m to return a
 * function that can be passed to Array.filter to filter
 * out all elements that are divisible by m in the array. */
test('hocmodfilter', () => {
  expect(hocmodfilter(7)(49)).toBe(true);
  expect(hocmodfilter(7)(48)).toBe(false);

  let one2twenty = [...Array(20).keys()];
  let m3s = one2twenty.filter(hocmodfilter(3));

  expect(m3s).toHaveLength(7);
  expect(m3s).toEqual([...Array(7).keys()].map((x) => 3 * x));
});

/*
 * Another variation on a counter
 */
test('that makeCounter is implemented via an object', () => {
  let c = new makeCounter(42);
  expect(c.get()).toBe(42);
  expect(Object.getPrototypeOf(c)).toEqual(Object.getPrototypeOf({}));
  let rnd = Math.round(Math.random() * 20);
  for (let i = 0; i < rnd; i++) {
    c.increment();
  }
  expect(c.get()).toBe(42 + rnd);
});

/*
 * React uses higher-order functions called hooks.
 * Let's implement the `useState` hook here.
 *
 * Unlike in React, we are calling setters returned by useState in the
 * function that calls useState. In React, this would be disallowed.
 */
test('that useState works', () => {
  function FunctionalReactComponent({ stage }) {
    // useState returns the current value of the state, and a setter to update it
    const [value, setValue] = useState(false);
    expect(typeof value).toBe('boolean');
    expect(setValue).toBeInstanceOf(Function);

    // as the function is called multiple times, useState must remember the most
    // recent state
    switch (stage) {
      case 'setup':
        expect(value).toBe(false);
        setValue(true);
        break;
      case 'flip':
        expect(value).toBe(true);
        setValue(false);
        break;
      case 'final':
        expect(value).toBe(false);
        break;
    }
  }

  const render = reactify(FunctionalReactComponent);
  for (let stage of ['setup', 'flip', 'final']) {
    render({ stage });
  }
});

test('that useState works with 2 hooks', () => {
  function FunctionalReactComponent({ stage }) {
    // if a function calls useState multiple times, the different calls
    // are identified by their order.  That is, the first useState call
    // must act on the first bit of state, the second call on the second,
    // and so on.
    // This is why React complains if it detects that you are calling
    // useState a different number of times
    // See https://legacy.reactjs.org/docs/hooks-rules.html#explanation
    // and https://react.dev/reference/rules/rules-of-hooks
    const [value, setValue] = useState(false);
    const [value2, setValue2] = useState(true);
    expect(typeof value).toBe('boolean');
    expect(typeof value2).toBe('boolean');
    expect(setValue).toBeInstanceOf(Function);
    expect(setValue2).toBeInstanceOf(Function);

    switch (stage) {
      case 'setup':
        expect(value).toBe(false);
        expect(value2).toBe(true);
        setValue(true);
        setValue2(false);
        break;
      case 'flip':
        expect(value).toBe(true);
        expect(value2).toBe(false);
        setValue(false);
        setValue2(true);
        break;
      case 'final':
        expect(value).toBe(false);
        expect(value2).toBe(true);
        break;
    }
  }

  const render = reactify(FunctionalReactComponent);
  for (let stage of ['setup', 'flip', 'final']) {
    render({ stage });
  }
});

test('that useState works with 2 hooks with different types', () => {
  function FunctionalReactComponent({ stage }) {
    const [value, setValue] = useState(false);
    const [value2, setValue2] = useState(42);
    expect(typeof value).toBe('boolean');
    expect(typeof value2).toBe('number');
    expect(setValue).toBeInstanceOf(Function);
    expect(setValue2).toBeInstanceOf(Function);

    switch (stage) {
      case 'setup':
        expect(value).toBe(false);
        expect(value2).toBe(42);
        setValue(true);
        setValue2(44);
        break;
      case 'flip':
        expect(value).toBe(true);
        expect(value2).toBe(44);
        setValue(false);
        setValue2(43);
        break;
      case 'final':
        expect(value).toBe(false);
        expect(value2).toBe(43);
        break;
    }
  }

  const render = reactify(FunctionalReactComponent);
  for (let stage of ['setup', 'flip', 'final']) {
    render({ stage });
  }
});

test('that useState works with multiple components', () => {
  let frcs = [];
  for (let i = 0; i < 5; i++) {
    let initialValue = i % 2 == 1;
    frcs.push(
      reactify(function FunctionalReactComponent({ stage }) {
        const [value, setValue] = useState(initialValue);
        expect(typeof value).toBe('boolean');
        expect(setValue).toBeInstanceOf(Function);

        switch (stage) {
          case 'setup':
            expect(value).toBe(initialValue);
            setValue(!initialValue);
            break;
          case 'flip':
            expect(value).toBe(!initialValue);
            setValue(initialValue);
            break;
          case 'final':
            expect(value).toBe(initialValue);
            break;
        }
      }),
    );
  }

  for (let stage of ['setup', 'flip', 'final']) {
    frcs.forEach((comp) => {
      // call the component with property 'stage'
      comp({ stage });
    });
  }
});

test('that useState works recursively', () => {
  //
  function makeInnerFunctionalReactComponent(initialValue) {
    let expectedValue = initialValue;
    return function InnerFunctionalReactComponent() {
      const [value, setValue] = useState(initialValue);
      expect(typeof value).toBe('number');
      expect(setValue).toBeInstanceOf(Function);
      expect(value).toEqual(expectedValue);
      expectedValue++;
      setValue(value + 1);
    };
  }

  let innerComp = [...Array(5).keys()]
    .map((x) => 100 * x)
    .map(makeInnerFunctionalReactComponent)
    .map(reactify);

  let outerComps = [];
  for (let i = 0; i < 4; i++) {
    outerComps.push(
      reactify(function OuterFunctionalReactComponent({ stage }) {
        const [innerStage, setInnerStage] = useState(0);
        expect(stage).toEqual(innerStage);
        innerComp.forEach((icomp) => icomp());
        setInnerStage(innerStage + 1);
      }),
    );
  }

  for (let i = 0; i < 4; i++) {
    outerComps.forEach((comp) => {
      comp({ stage: i });
    });
  }
});
