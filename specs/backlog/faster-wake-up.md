# Wake a table faster

A sleeping table plays every step of its match again, which takes up to about 30 ms of computing. If that ever becomes a problem, store the state at the start of each deal and replay only the current deal.
