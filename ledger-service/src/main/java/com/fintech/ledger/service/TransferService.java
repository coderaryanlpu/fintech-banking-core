package com.fintech.ledger.service;

import com.fintech.ledger.entity.Account;
import com.fintech.ledger.entity.Transaction;
import com.fintech.ledger.repository.AccountRepository;
import com.fintech.ledger.repository.TransactionRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TransferService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;

    @Transactional
    public Transaction executeTransfer(Long fromAccountId, Long toAccountId, BigDecimal amount, String idempotencyKey) {
        // 1. Check Idempotency
        if (transactionRepository.findByIdempotencyKey(idempotencyKey).isPresent()) {
            return transactionRepository.findByIdempotencyKey(idempotencyKey).get();
        }

        // 2. Lock & Load Accounts
        // We lock the "from" account exclusively to prevent concurrent overdrafts.
        // We lock "to" account to prevent lost updates (though JPA optimistic locking also helps).
        // Deadlock prevention: Always lock in consistent order (smaller ID first).
        Long firstLock = Math.min(fromAccountId, toAccountId);
        Long secondLock = Math.max(fromAccountId, toAccountId);

        Account firstAccount = accountRepository.findByIdForUpdate(firstLock)
                .orElseThrow(() -> new RuntimeException("Account not found: " + firstLock));
        Account secondAccount = accountRepository.findByIdForUpdate(secondLock)
                .orElseThrow(() -> new RuntimeException("Account not found: " + secondLock));

        // Assign to correct variables
        if (firstAccount.getId().equals(fromAccountId)) {
            fromAccount = firstAccount;
            toAccount = secondAccount;
        } else {
            fromAccount = secondAccount;
            toAccount = firstAccount;
        }


        // 3. Validation
        if (fromAccount.getBalance().compareTo(amount) < 0) {
            throw new RuntimeException("Insufficient funds");
        }
        if (!fromAccount.getCurrency().equals(toAccount.getCurrency())) {
            throw new RuntimeException("Currency mismatch");
        }

        // 4. Update Balances
        fromAccount.setBalance(fromAccount.getBalance().subtract(amount));
        toAccount.setBalance(toAccount.getBalance().add(amount));

        accountRepository.save(fromAccount);
        accountRepository.save(toAccount);

        // 5. Record Transaction
        Transaction tx = new Transaction();
        tx.setFromAccountId(fromAccountId);
        tx.setToAccountId(toAccountId);
        tx.setAmount(amount);
        tx.setStatus(Transaction.TransactionStatus.COMPLETED);
        tx.setIdempotencyKey(idempotencyKey);
        
        return transactionRepository.save(tx);
    }
    
    public Account getAccount(Long id) {
        return accountRepository.findById(id).orElseThrow(() -> new RuntimeException("Account not found"));
    }
}
