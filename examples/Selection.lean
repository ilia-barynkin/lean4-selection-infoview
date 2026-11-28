#eval 6 * 7
#eval [1, 2, 3].reverse

example (p q : Prop) : p → q → p := by
  intro hp
  intro hq
  exact hp
