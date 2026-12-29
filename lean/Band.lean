/-! A price band on a made-up exchange. Every waiting order stays inside it. -/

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

/-- What the exchange does. A move cancels the orders it leaves outside. -/
def step (b : Book) : Event → Book
  | .order p => if Inside b.ref p then { b with orders := p :: b.orders } else b
  | .move r => { ref := r, orders := b.orders.filter fun p => Inside r p }

/-- The empty book keeps the rule. -/
theorem empty_safe (ref : Int) : Safe { ref := ref, orders := [] } := by
  intro p hp
  cases hp

/-- One event never breaks the rule. -/
theorem step_safe (b : Book) (e : Event) (h : Safe b) : Safe (step b e) := by
  cases e with
  | order p =>
    by_cases hp : Inside b.ref p
    · simp only [step, ite_eq_left hp]
      intro q hq
      cases hq with
      | head => exact hp
      | tail _ hq => exact h q hq
    · simp only [step, ite_eq_right hp]
      exact h
  | move r =>
    intro q hq
    exact of_decide_eq_true (List.mem_filter.mp hq).2

/-- So no number of events breaks it. -/
theorem always_safe (events : List Event) : ∀ b, Safe b → Safe (events.foldl step b) := by
  induction events with
  | nil => exact fun _ h => h
  | cons e _ ih => exact fun b h => ih _ (step_safe b e h)

/-- The same exchange, but it forgets to cancel. -/
def forgetful (b : Book) : Event → Book
  | .move r => { b with ref := r }
  | .order p => step b (.order p)

/-- Now the rule can break: 105 waits, and the price drops from 100 to 90. -/
theorem forgetting_breaks_it : ∃ b e, Safe b ∧ ¬ Safe (forgetful b e) := by
  refine ⟨{ ref := 100, orders := [105] }, .move 90, ?_, ?_⟩
  · intro p hp
    cases hp with
    | head => decide
    | tail _ hp => cases hp
  · intro h
    exact absurd (h 105 (.head _)) (by decide)
