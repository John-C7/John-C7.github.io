/-! A price band on a made-up exchange. No waiting order may sit outside the band. -/

/-- The reference price, and the price of every waiting order. -/
structure Book where
  ref : Int
  orders : List Int

/-- Within 10 of the reference price. -/
def Inside (ref price : Int) : Prop := ref - 10 ≤ price ∧ price ≤ ref + 10

instance (ref price : Int) : Decidable (Inside ref price) :=
  inferInstanceAs (Decidable (_ ∧ _))

/-- The rule. -/
def Safe (b : Book) : Prop := ∀ p ∈ b.orders, Inside b.ref p

inductive Event where
  | order (price : Int)
  | move (ref : Int)

/-- What the exchange does. When the price moves, orders left outside are cancelled. -/
def step (b : Book) : Event → Book
  | .order p => if Inside b.ref p then { b with orders := p :: b.orders } else b
  | .move r => { ref := r, orders := b.orders.filter fun p => Inside r p }

/-- One event never breaks the rule. -/
theorem step_safe (b : Book) (e : Event) (h : Safe b) : Safe (step b e) := by
  cases e with
  | order p =>
    by_cases hp : Inside b.ref p
    · simp only [step, if_pos hp]
      intro q hq
      cases hq with
      | head => exact hp
      | tail _ hq => exact h q hq
    · simp only [step, if_neg hp]
      exact h
  | move r =>
    intro q hq
    exact of_decide_eq_true (List.mem_filter.mp hq).2

/-- So no number of events breaks it. -/
theorem always_safe (events : List Event) : ∀ b, Safe b → Safe (events.foldl step b) := by
  induction events with
  | nil => exact fun _ h => h
  | cons e _ ih => exact fun b h => ih _ (step_safe b e h)

/-- Forget to cancel, and the rule is false: 105 waits, and the price drops to 90. -/
theorem forgetting_breaks_it : ¬ Safe { ref := 90, orders := [105] } :=
  fun h => absurd (h 105 (List.mem_singleton.mpr rfl)) (by decide)
